const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return []
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter((element) => {
    if (element.hasAttribute('hidden') || element.getAttribute('aria-hidden') === 'true') return false
    return element.getClientRects().length > 0
  })
}

/** 把 Tab 焦点限制在容器内；返回 true 表示已经接管这次按键。 */
export function trapTabKey(container: HTMLElement | null, event: KeyboardEvent): boolean {
  if (event.key !== 'Tab' || !container) return false
  const items = getFocusableElements(container)
  if (!items.length) {
    event.preventDefault()
    container.focus()
    return true
  }

  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  const inside = active instanceof HTMLElement && container.contains(active)

  if (event.shiftKey && (!inside || active === first)) {
    event.preventDefault()
    last.focus()
    return true
  }
  if (!event.shiftKey && (!inside || active === last)) {
    event.preventDefault()
    first.focus()
    return true
  }
  return false
}
