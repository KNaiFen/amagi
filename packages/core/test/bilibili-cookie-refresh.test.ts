import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'

import { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios'

import { bilibiliFetcher, createAmagiClient, refreshCredential } from '../src'

const oldCookie = 'SESSDATA=old-session; bili_jct=old-csrf; buvid3=stay=='
const newCookie = 'SESSDATA=new-session; bili_jct=new-csrf; buvid3=stay==; DedeUserID=123'
const oldToken = 'old-token'
const credential = { cookie: newCookie, refreshToken: 'new-token' }
const timestamp = 1700000000000

const mockProtocol = (options: { refreshCode?: number, confirmCode?: number, timeout?: boolean, noTimestamp?: boolean } = {}) => {
  const requests: InternalAxiosRequestConfig[] = []
  const adapter: AxiosAdapter = async config => {
    requests.push(config)
    const path = new URL(config.url!).pathname
    const response = (data: unknown, headers = {}) => ({ config, data, headers, status: 200, statusText: 'OK' })
    if (path.endsWith('/cookie/info')) {
      return response({ code: 0, data: { refresh: false, ...(options.noTimestamp ? {} : { timestamp }) } })
    }
    if (path.startsWith('/correspond/1/')) return response('<div id="1-name">refresh-csrf</div>')
    if (path.endsWith('/cookie/refresh')) {
      return response({ code: options.refreshCode ?? 0, data: { refresh_token: credential.refreshToken } }, {
        'set-cookie': ['SESSDATA=new-session; Path=/; HttpOnly', 'bili_jct=new-csrf; SameSite=None', 'DedeUserID=123; Domain=.bilibili.com']
      })
    }
    if (path.endsWith('/confirm/refresh')) {
      if (options.timeout) throw new AxiosError(`timeout: ${oldToken} ${newCookie}`, 'ECONNABORTED', config)
      return response({ code: options.confirmCode ?? 0, message: oldToken })
    }
    assert.fail(`unexpected path: ${path}`)
  }
  return { adapter, requests }
}

test('bound refresh follows four requests with refresh=false, uses server time, and awaits persistence before confirming', async (t) => {
  const encrypt = crypto.subtle.encrypt.bind(crypto.subtle)
  const plaintext: string[] = []
  t.mock.method(crypto.subtle, 'encrypt', (algorithm, key, data) => {
    plaintext.push(new TextDecoder().decode(data))
    return encrypt(algorithm, key, data)
  })
  const { adapter, requests } = mockProtocol()
  const client = createAmagiClient({ cookies: { bilibili: oldCookie }, request: { headers: { cookie: 'unexpected' } } })
  const result = await client.bilibili.fetcher.refreshCredential({
    refreshToken: oldToken,
    onCredentialIssued: async next => {
      assert.deepEqual(next, credential)
      assert.equal(requests.length, 3)
      await new Promise(resolve => setImmediate(resolve))
      assert.equal(requests.length, 3)
    }
  }, { adapter })
  assert.deepEqual(result, { ok: true, status: 'confirmed', credential })
  assert.deepEqual(plaintext, [`refresh_${timestamp}`])
  assert.deepEqual(requests.map(request => request.method), ['get', 'get', 'post', 'post'])
  assert.equal(requests[0].url, 'https://passport.bilibili.com/x/passport-login/web/cookie/info')
  assert.deepEqual(requests[0].params, { csrf: 'old-csrf' })
  assert.match(requests[1].url!, /^https:\/\/www\.bilibili\.com\/correspond\/1\/[a-f0-9]{256}$/)
  assert.equal(requests[2].url, 'https://passport.bilibili.com/x/passport-login/web/cookie/refresh')
  assert.equal(requests[3].url, 'https://passport.bilibili.com/x/passport-login/web/confirm/refresh')
  assert.deepEqual(requests.map(request => request.headers.get('Cookie')), [oldCookie, oldCookie, oldCookie, newCookie])
  assert.equal(requests[2].headers.getContentType(), 'application/x-www-form-urlencoded')
  assert.equal(requests[3].headers.getContentType(), 'application/x-www-form-urlencoded')
  assert.deepEqual(Object.fromEntries(new URLSearchParams(requests[2].data)), {
    csrf: 'old-csrf', refresh_csrf: 'refresh-csrf', source: 'main_web', refresh_token: oldToken
  })
  assert.deepEqual(Object.fromEntries(new URLSearchParams(requests[3].data)), {
    csrf: 'new-csrf', refresh_token: oldToken
  })
})

test('uses the local clock only when cookie/info has no timestamp', async (t) => {
  t.mock.method(Date, 'now', () => timestamp + 1)
  const encrypt = crypto.subtle.encrypt.bind(crypto.subtle)
  const spy = t.mock.method(crypto.subtle, 'encrypt', (algorithm, key, data) => {
    assert.equal(new TextDecoder().decode(data), `refresh_${timestamp + 1}`)
    return encrypt(algorithm, key, data)
  })
  const { adapter } = mockProtocol({ noTimestamp: true })
  assert.equal((await refreshCredential({ refreshToken: oldToken }, oldCookie, { adapter })).ok, true)
  assert.equal(spy.mock.callCount(), 1)
})

test('refresh rejection does not persist, confirm, or retry the POST', async () => {
  const { adapter, requests } = mockProtocol({ refreshCode: -111 })
  let persistCount = 0
  const result = await bilibiliFetcher.refreshCredential({
    refreshToken: oldToken,
    onCredentialIssued: () => { persistCount++ }
  }, oldCookie, { adapter })
  assert.deepEqual(result, { ok: false, status: 'failed', stage: 'refresh', message: 'B 站未返回完整的新登录凭证', code: -111 })
  assert.equal(persistCount, 0)
  assert.equal(requests.length, 3)
})

test('persistence rejection suppresses the confirmation request and does not expose the thrown value', async () => {
  const { adapter, requests } = mockProtocol()
  const result = await refreshCredential({
    refreshToken: oldToken,
    onCredentialIssued: () => { throw new Error(credential.refreshToken) }
  }, oldCookie, { adapter })
  assert.equal(result.status, 'failed')
  assert.equal(!result.ok && result.stage, 'persist')
  assert.equal(JSON.stringify(result).includes(credential.refreshToken), false)
  assert.equal(requests.length, 3)
})

for (const options of [{ confirmCode: -101 }, { timeout: true }]) {
  test(`confirmation ${options.timeout ? 'timeout' : 'rejection'} keeps the issued credentials without retry`, async () => {
    const { adapter, requests } = mockProtocol(options)
    let saved: typeof credential | undefined
    const result = await refreshCredential({ refreshToken: oldToken, onCredentialIssued: next => { saved = next } }, oldCookie, { adapter })
    assert.equal(result.status, 'confirm_failed')
    if (result.status !== 'confirm_failed') assert.fail('expected confirmation failure')
    assert.equal(result.stage, 'confirm')
    assert.equal(result.code, options.confirmCode)
    assert.deepEqual(result.credential, credential)
    assert.deepEqual(saved, credential)
    assert.equal(result.message.includes(oldToken), false)
    assert.equal(result.message.includes(newCookie), false)
    assert.equal(requests.length, 4)
  })
}
