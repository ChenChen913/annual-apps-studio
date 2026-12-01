// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FullscreenPreview } from '../src/components/FullscreenPreview'
import { createDefaultDoc } from '../src/data/defaultProject'

afterEach(() => {
  cleanup()
  document.body.style.overflow = ''
})

describe('全屏海报预览', () => {
  it('渲染完整海报、画幅信息与退出按钮', () => {
    render(<FullscreenPreview doc={createDefaultDoc()} onClose={() => {}} />)

    expect(screen.getByRole('dialog', { name: '海报全屏预览' })).toBeTruthy()
    expect(
      screen.getByRole('dialog').querySelector('.fullscreen-preview__meta b')?.textContent,
    ).toBe('2026 年我的年度软件')
    expect(screen.getByText(/1600 × 900/)).toBeTruthy()
    expect(screen.getByRole('button', { name: '退出全屏预览' })).toBeTruthy()
    expect(document.querySelectorAll('.poster')).toHaveLength(1)
  })

  it('按 Esc 关闭，并恢复页面滚动', () => {
    const onClose = vi.fn()
    const { unmount } = render(<FullscreenPreview doc={createDefaultDoc()} onClose={onClose} />)

    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)

    unmount()
    expect(document.body.style.overflow).toBe('')
  })

  it('点击空白背景关闭，点击海报本身不会误关', () => {
    const onClose = vi.fn()
    render(<FullscreenPreview doc={createDefaultDoc()} onClose={onClose} />)

    fireEvent.click(document.querySelector('.poster') as Element)
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(document.querySelector('.fullscreen-preview__stage') as Element)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('可切换到实际大小，画布按原始尺寸滚动查看', () => {
    render(<FullscreenPreview doc={createDefaultDoc()} onClose={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: '实际大小' }))
    expect(screen.getByRole('button', { name: '适应屏幕' })).toBeTruthy()
    expect(document.querySelector('.fullscreen-preview__stage')?.classList.contains('is-actual')).toBe(
      true,
    )
    expect(document.querySelector<HTMLElement>('.fullscreen-preview__frame')?.style.width).toBe(
      '1600px',
    )
  })
})
