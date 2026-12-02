import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'

const root = createRoot(document.getElementById('root')!)

root.render(
  <StrictMode>
    <ErrorBoundary
      fallback={(error, reset) => (
        <div className="fatal-screen">
          <h1>编辑器出错了</h1>
          <p>画布没能正常渲染。已有的海报数据仍保存在本机 IndexedDB 中，刷新页面通常可以恢复。</p>
          <pre>{error.message}</pre>
          <div className="fatal-actions">
            <button type="button" className="btn btn-primary" onClick={reset}>
              重试渲染
            </button>
            <button type="button" className="btn" onClick={() => window.location.reload()}>
              刷新页面
            </button>
          </div>
        </div>
      )}
    >
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error) => {
      console.warn('离线缓存注册失败，不影响在线使用。', error)
    })
  })
}
