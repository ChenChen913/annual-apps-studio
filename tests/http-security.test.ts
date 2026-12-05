import { describe, expect, it } from 'vitest'
import { isAllowedHost, isAllowedOrigin } from '../scripts/lib/http-security.mjs'

describe('本地 AI HTTP 服务访问边界', () => {
  it('只接受当前端口的回环 Host', () => {
    expect(isAllowedHost('127.0.0.1:4310', 4310)).toBe(true)
    expect(isAllowedHost('localhost:4310', 4310)).toBe(true)
    expect(isAllowedHost('127.0.0.1:9999', 4310)).toBe(false)
    expect(isAllowedHost('evil.example:4310', 4310)).toBe(false)
    expect(isAllowedHost(undefined, 4310)).toBe(false)
  })

  it('无 Origin 的 CLI / Agent 请求放行', () => {
    expect(isAllowedOrigin('')).toBe(true)
    expect(isAllowedOrigin(undefined)).toBe(true)
  })

  it('只接受本机 http Origin', () => {
    expect(isAllowedOrigin('http://127.0.0.1:4180')).toBe(true)
    expect(isAllowedOrigin('http://localhost:5173')).toBe(true)
    expect(isAllowedOrigin('https://evil.example')).toBe(false)
    expect(isAllowedOrigin('http://evil.example')).toBe(false)
    expect(isAllowedOrigin('null')).toBe(false)
    expect(isAllowedOrigin('file://')).toBe(false)
  })
})
