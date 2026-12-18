import { getCanvas } from '../data/ratios'
import type { PosterDoc } from '../types'
import { renderPosterDataUrl } from './export'

/**
 * 打印（P2）。
 *
 * 直接把预览 DOM 栅格化后放进新窗口，避免把整套 React 样式带进打印页：
 *  - A4：190mm 宽，10mm 出血；
 *  - 热敏小票：80mm 纸卷，2mm 边距，长度随内容；
 * 其他模板走 A4。窗口先打开再异步渲染，避免被浏览器拦截。
 */
export async function printPoster(node: HTMLElement, doc: PosterDoc) {
  const win = window.open('', '_blank')
  const canvas = getCanvas(doc.ratio)
  try {
    const { dataUrl } = await renderPosterDataUrl(node, {
      width: canvas.width,
      height: canvas.height,
      scale: 2,
      format: 'png',
    })
    const receipt = doc.templateId === 'receipt'
    // CSS 不接受 80mm auto 的混合尺寸，按实际纵横比算出完整卷长。
    const page = receipt ? '80mm ' + Math.ceil((76 * canvas.height) / canvas.width + 4) + 'mm' : 'A4'
    const margin = receipt ? '2mm' : '10mm'
    const width = receipt ? '76mm' : Math.min(190, (276 * canvas.width) / canvas.height) + 'mm'
    const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(doc.title)}</title>
<style>
  @page { size: ${page}; margin: ${margin}; }
  html, body { margin: 0; padding: 0; background: #fff; }
  img {
    display: block;
    width: ${width};
    height: auto;
    margin: 0 auto;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  @media screen {
    body { padding: 16px; background: #e8e4da; }
    img { box-shadow: 0 12px 30px rgba(0,0,0,.18); }
  }
</style>
</head>
<body><img src="${dataUrl}" alt="${escapeHtml(doc.title)}" onload="window.focus();window.print();" /></body>
</html>`
    if (!win) throw new Error('浏览器拦截了打印窗口，请允许弹出窗口后重试')
    win.document.open()
    win.document.write(html)
    win.document.close()
  } catch (error) {
    win?.close()
    throw error
  }
}

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
