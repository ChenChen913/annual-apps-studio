import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  update: vi.fn(),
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
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('读取失败后拒绝写入，避免默认文档覆盖原存档', async () => {
    mocks.get.mockRejectedValueOnce(new Error('simulated read failure'))
    const storage = await loadStorage()

    await storage.idbStorage.getItem('annual-apps-studio-v2')
    await storage.idbStorage.setItem('annual-apps-studio-v2', '{"doc":{"title":"默认"}}')
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(mocks.update).not.toHaveBeenCalled()
    expect(storage.getSaveState()).toBe('read-error')
  })

  it('正常读取后才允许节流写入', async () => {
    mocks.get.mockResolvedValue(undefined)
    const storage = await loadStorage()

    expect(await storage.idbStorage.getItem('annual-apps-studio-v2')).toBeNull()
    mocks.update.mockImplementationOnce(async (_name, fn) => {
      expect(fn(undefined)).toBe('{"doc":{}}')
    })
    await storage.idbStorage.setItem('annual-apps-studio-v2', '{"doc":{}}')
    await new Promise((resolve) => setTimeout(resolve, 420))

    expect(mocks.update).toHaveBeenCalledTimes(1)
    expect(storage.getSaveState()).toBe('saved')
  })

  it('不同键的成功不能清除失败，保留副本重试', async () => {
    const s = await loadStorage()
    mocks.update.mockRejectedValueOnce(new Error('quota'))
    s.idbStorage.setItem(s.DRAFTS, 'draft')
    expect(await s.commitStorage(s.DRAFTS)).toBe(false)
    s.idbStorage.setItem(s.DOCUMENT, 'doc')
    await s.commitStorage(s.DOCUMENT)
    expect(s.getSaveState()).toBe('error')
    expect(await s.commitStorage(s.DRAFTS)).toBe(true)
    expect(s.getSaveState()).toBe('saved')
  })

  it('已被另一个标签页改写时禁止旧副本覆盖', async () => {
    const s = await loadStorage()
    mocks.update.mockImplementationOnce(async (_k, fn) => fn('remote'))
    s.idbStorage.setItem(s.DOCUMENT, 'local')
    expect(await s.commitStorage(s.DOCUMENT)).toBe(false)
    expect(s.getSaveState()).toBe('conflict')
    expect(await s.commitStorage(s.DOCUMENT)).toBe(false)
  })

  it('只序列化最后一次的快照', async () => {
    const s = await loadStorage()
    const stringify = vi.fn(() => 'doc')
    mocks.update.mockImplementationOnce(async (_k, fn) => fn(undefined))
    for (let i = 0; i < 20; i++) s.idbStorage.setItem(s.DOCUMENT, stringify)
    await s.commitStorage(s.DOCUMENT)
    expect(stringify).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['annual-apps-studio-v2', { version: 5, state: { doc: {} } }],
    ['annual-apps-drafts-v1', { version: 0, state: { drafts: [null] } }],
    ['annual-apps-studio-icon-library', { version: 1, state: { saved: 42 } }],
  ] as const)('异常或未来格式 %s 保留原件', async (key, record) => {
    mocks.get.mockResolvedValueOnce(JSON.stringify(record))
    const store = await loadStorage()
    expect(await store.idbStorage.getItem(key)).toBeNull()
    store.idbStorage.setItem(key, '覆盖')
    expect(await store.commitStorage(key)).toBe(false)
    expect(store.getSaveState()).toBe('read-error')
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('AI 渲染页使用空存储，不碰用户存档', async () => {
    const storage = await loadStorage()
    expect(storage.isAiRenderPage('?ai=1')).toBe(true)
    expect(storage.isAiRenderPage('?foo=1')).toBe(false)
    expect(storage.memoryStorage.getItem()).toBeNull()
  })
})
