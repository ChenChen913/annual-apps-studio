import { useEffect } from 'react'
import {
  AI_BRIDGE_VERSION,
  getAiSchema,
  renderAiPoster,
  type AnnualAiBridge,
} from '../lib/aiBridge'

/**
 * 只在 ?ai=1 时暴露 window.__annualAI，正常编辑页面不挂这个入口。
 * 外部 AI Agent 通过本地 HTTP 服务或 CLI 驱动它；它不直接接收自然语言。
 */
export function AiBridge() {
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (!params.has('ai')) return

    const api: AnnualAiBridge = {
      version: AI_BRIDGE_VERSION,
      ready: true,
      schema: getAiSchema,
      render: renderAiPoster,
    }
    window.__annualAI = api

    return () => {
      if (window.__annualAI === api) delete window.__annualAI
    }
  }, [])

  return null
}
