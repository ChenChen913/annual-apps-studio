// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { isEditableTarget } from '../src/lib/keyboard'

function make(html: string): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild as HTMLElement
}

describe('全局快捷键让出输入框（审查报告 P0-4）', () => {
  it('文本类输入框、文本域、下拉框与 contenteditable 都让出 Ctrl/Cmd+Z', () => {
    for (const html of [
      '<input type="text">',
      '<input type="search">',
      '<input type="number">',
      '<input>',
      '<textarea></textarea>',
      '<select><option>1</option></select>',
      '<div contenteditable="true"><span>标题</span></div>',
    ]) {
      const node = make(html)
      // contenteditable 的子元素同样算可编辑
      const target = node.querySelector('span') ?? node
      expect(isEditableTarget(target), html).toBe(true)
    }
  })

  it('按钮、复选框、滑杆与普通元素不拦截', () => {
    for (const html of [
      '<input type="checkbox">',
      '<input type="range">',
      '<input type="color">',
      '<button>下载</button>',
      '<div>海报</div>',
      '<span>分类</span>',
    ]) {
      expect(isEditableTarget(make(html)), html).toBe(false)
    }
  })

  it('window / document / null 不是可编辑目标', () => {
    expect(isEditableTarget(null)).toBe(false)
    expect(isEditableTarget(window)).toBe(false)
    expect(isEditableTarget(document)).toBe(false)
  })
})
