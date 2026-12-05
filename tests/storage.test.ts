import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  del: vi.fn(),
}))

vi.mock('idb-keyval', () => mocks)

async function loadStorage() {
  vi.resetModules()
  return import('../src/lib/storage')
}

describe('IndexedDB 存储保护', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.get.mockResolvedValue(undefined)
    mocks.set.mockResolvedValue(undefined)
    mocks.del.mockResolvedValue(undefined)
  })

  it('读取失败返回 null，并标记 read-error', async () => {
    mocks.get.mockRejectedValueOnce(new Error('simulated read failure'))
    const storage = await loadStorage()

    await expect(storage.idbStorage.getItem('annual-apps-studio-v2')).resolves.toBeNull()
    expect(storage.getSaveState()).toBe('read-error')
  })

  it('读到损坏 JSON 也按读取失败处理，不能继续写', async () => {
    mocks.get.mockResolvedValueOnce('{"doc":')
    const storage = await loadStorage()

    await expect(storage.idbStorage.getItem('annual-apps-studio-v2')).resolves.toBeNull()
    expect(storage.getSaveState()).toBe('read-error')
    await storage.idbStorage.setItem('annual-apps-studio-v2', '{"doc":{}}')
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(mocks.set).not.toHaveBeenCalled()
  })

  it('读取失败后拒绝写入，避免默认文档覆盖原存档', async () => {
    mocks.get.mockRejectedValueOnce(new Error('simulated read failure'))
    const storage = await loadStorage()

    await storage.idbStorage.getItem('annual-apps-studio-v2')
    await storage.idbStorage.setItem('annual-apps-studio-v2', '{"doc":{"title":"默认"}}')
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(mocks.set).not.toHaveBeenCalled()
    expect(storage.getSaveState()).toBe('read-error')
  })

  it('正常读取后才允许节流写入', async () => {
    mocks.get.mockResolvedValue(undefined)
    const storage = await loadStorage()

    expect(await storage.idbStorage.getItem('annual-apps-studio-v2')).toBeNull()
    await storage.idbStorage.setItem('annual-apps-studio-v2', '{"doc":{}}')
    await new Promise((resolve) => setTimeout(resolve, 420))

    expect(mocks.set).toHaveBeenCalledWith('annual-apps-studio-v2', '{"doc":{}}')
  })

  it('AI 渲染页使用空存储，不碰用户存档', async () => {
    const storage = await loadStorage()
    expect(storage.isAiRenderPage('?ai=1')).toBe(true)
    expect(storage.isAiRenderPage('?foo=1')).toBe(false)
    expect(storage.memoryStorage.getItem()).toBeNull()
  })
})
