import { useEffect, useRef } from 'react'
import { BACKGROUND_MAP } from '../../data/backgrounds'
import { usePosterStore } from '../../store/posterStore'
import { useUiStore } from '../../store/uiStore'

// 手动选图先解码。用户已离开面板、又点了其他图或切换了项目时，丢弃迟到的结果。
export function useBackgroundSelection() {
  const request = useRef({ serial: 0 })
  useEffect(() => {
    const pending = request.current
    return () => {
      pending.serial++
    }
  }, [])
  return async (id: string) => {
    const bg = BACKGROUND_MAP.get(id)
    if (!bg) return false
    const serial = ++request.current.serial
    const doc = usePosterStore.getState().doc
    const fresh = () => serial === request.current.serial && doc === usePosterStore.getState().doc
    if (bg.src) {
      const image = new Image()
      image.src = bg.src
      try {
        await image.decode()
      } catch {
        if (fresh()) useUiStore.getState().showToast('图片未下载或加载失败，已保留原背景。请联网重试')
        return false
      }
    }
    if (!fresh()) return false
    usePosterStore.getState().setBackground(id)
    return true
  }
}
