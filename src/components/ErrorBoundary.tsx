import { Component, type ErrorInfo, type ReactNode } from 'react'

type ErrorBoundaryProps = {
  children: ReactNode
  /** 渲染出错时显示的替代内容；reset 用于清掉错误状态重试 */
  fallback: (error: Error, reset: () => void) => ReactNode
}

type ErrorBoundaryState = { error: Error | null }

/**
 * 错误边界。
 *
 * 之前任一模板在特定数据下抛错（例如空分类 + 极端字号），错误会冒到根节点，
 * 整个编辑器变成白屏，用户连导出和备份的机会都没有。这里放两层：
 *  - 根节点一层：兜住编辑器本身，显示可复制的错误信息；
 *  - 海报画布一层：模板崩了只影响画布，右侧面板仍然可用，可以切回别的模板。
 *
 * 切换模板 / 画幅时由父组件用 `key` 重建边界，而不是在 componentDidUpdate 里
 * 重置 state —— 后者会多一次渲染，也容易和 render 阶段的状态不一致。
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  reset = () => this.setState({ error: null })

  render() {
    if (this.state.error) return this.props.fallback(this.state.error, this.reset)
    return this.props.children
  }
}
