/**
 * 全局快捷键的让出判断（审查报告 P0-4）。
 *
 * 焦点在文本输入框里时，Ctrl/Cmd+Z 属于浏览器原生撤销栈（用户正在改标题、备注、
 * 网址），全局监听不应该 preventDefault 去调应用级 undo/redo。
 */

const NON_TEXT_INPUT = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
])

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  // contenteditable 里的子元素同样算可编辑
  if (target.closest('[contenteditable=""], [contenteditable="true"]')) return true
  const tag = target.tagName
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') return !NON_TEXT_INPUT.has((target as HTMLInputElement).type)
  return false
}
