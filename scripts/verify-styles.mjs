import { measurePoster } from '../src/lib/measure.mjs'
import { findBrowser } from './lib/renderer.mjs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs/promises'
const server = await preview({
  preview: { host: '127.0.0.1', port: 5229, strictPort: true },
  logLevel: 'error',
})
const browser = await chromium.launch({ executablePath: findBrowser(), headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, serviceWorkers: 'block' })
const dir = 'test-results/plates/after'
const updatePreviews = process.argv.includes('--update-previews')
const diagnostics = {}
await fs.mkdir(dir, { recursive: true })
const geo = {}
try {
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForTimeout(400)
  await page.addStyleTag({ content: '.app-toast{visibility:hidden!important}' })
  const p = page.locator('.preview-frame .poster')
  const tab = (id) => page.click('[data-tab="' + id + '"]')
  const shot = async (name, ratio, quickStyle = false) => {
    await page.click('[data-ratio="' + ratio + '"]')
    await page.waitForTimeout(300)
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(
        [...document.querySelectorAll('.preview-frame img')].map((i) => i.decode().catch(() => {})),
      )
    })
    const key = name + '-' + ratio.replace(':', 'x')
    const report = await p.evaluate(measurePoster)
    diagnostics[key] = report
    if (report.message) console.log(key, report.message, report.examples)
    if (report.blocked || report.escaped || report.header) process.exitCode = 1
    if (name === 'elegant')
      geo[key] = await p.evaluate((el) =>
        [...el.querySelectorAll('.poster-title,.poster-category,.poster-icon')].map((i) => [
          i.offsetLeft,
          i.offsetTop,
          i.offsetWidth,
          i.offsetHeight,
        ]),
      )
    const png = await p.screenshot({ path: dir + '/' + key + '.png', animations: 'disabled' })
    if (updatePreviews && quickStyle && ratio === '16:9') {
      if (report.message) throw new Error(key + ' 的速选缩略图存在排版问题')
      const preview = await page.evaluate(
        async (src) => {
          const img = new Image()
          img.src = src
          await img.decode()
          const canvas = document.createElement('canvas')
          canvas.width = 360
          canvas.height = 203
          const ctx = canvas.getContext('2d')
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          return canvas.toDataURL('image/webp', 0.94).split(',')[1]
        },
        'data:image/png;base64,' + png.toString('base64'),
      )
      await fs.writeFile('public/previews/' + name + '.webp', Buffer.from(preview, 'base64'))
    }
  }
  const ratios = ['16:9', '4:5', '3:4', '1:1', '9:16', '2:3']
  await tab('style')
  const styles = await page
    .locator('[data-template-id]')
    .evaluateAll((els) => els.map((e) => e.dataset.templateId))
  for (const name of styles.filter((id) => !['coverWall', 'shelf', 'todo', 'receipt'].includes(id))) {
    await page.click('[data-template-id="' + name + '"]')
    await tab('content')
    for (const ratio of ratios) await shot(name, ratio, true)
    await tab('style')
  }
  await tab('content')
  for (const name of ['creators', 'tier', 'list', 'receipt', 'films', 'music', 'books']) {
    if (name === 'receipt') {
      await tab('style')
      await page.click('[data-template-id="receipt"]')
      await tab('content')
    } else {
      if (await page.locator('.type-switch:not([open])').count()) await page.click('.type-switch summary')
      await page
        .locator('[data-content-kind="' + name + '"] button')
        .first()
        .click()
    }
    for (const ratio of ratios) await shot(name, ratio)
  }
  if (Object.keys(diagnostics).length !== 114) throw new Error('模板或画幅数量不符')
  console.log('已保存 114 张分画幅样张和诊断记录', dir)
  await fs.writeFile(dir + '/diagnostics.json', JSON.stringify(diagnostics, null, 2))
  await fs.writeFile(dir + '/geo.json', JSON.stringify(geo))
} finally {
  await browser.close()
  await server.close()
}
