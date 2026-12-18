import { templateCompatibility } from './templateCompatibility'
import { measurePoster } from './measure.mjs'
import { useUiStore } from '../store/uiStore'
import { usePosterStore } from '../store/posterStore'
import type { PosterDoc } from '../types'

export async function preflight(node: HTMLElement, doc: PosterDoc) {
  const { askConfirm, showToast } = useUiStore.getState()
  await document.fonts.ready
  await Promise.all(Array.from(node.querySelectorAll('img'), (i) => i.decode().catch(() => null)))
  const result = measurePoster(node)
  if (result.blocked) {
    showToast(result.message + '。请先检查素材、减少条目或更换画幅')
    return false
  }
  const fit = templateCompatibility(doc.kind, doc.templateId)
  const warning = [
    result.message,
    result.examples.join('、'),
    fit.level === 'fallback' && doc.kind !== 'tier' ? fit.reason : '',
  ]
    .filter(Boolean)
    .join('。')
  if (
    warning &&
    !(await askConfirm({
      title: '请检查导出效果',
      message: warning,
      cancelLabel: '返回调整',
      confirmLabel: '按当前画面继续',
    }))
  )
    return false
  if (!node.isConnected || usePosterStore.getState().doc !== doc) {
    showToast('海报已变化，请重新导出')
    return false
  }
  return true
}
