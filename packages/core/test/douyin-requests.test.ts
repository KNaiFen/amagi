import assert from 'node:assert/strict'
import test from 'node:test'

import type { AxiosAdapter } from 'axios'

import { createAmagiClient, douyinSign } from '../src'
import { UIFID_COOKIE_NAMES } from '../src/platform/douyin/cookie'

const options = { aweme_id: '7657916175708779685', typeMode: 'strict' } as const
const work = { status_code: 0, aweme_detail: { aweme_id: options.aweme_id, desc: '这个作品里提到验证码' } }
const fetchWork = (adapter: AxiosAdapter, cookie?: string) =>
  createAmagiClient({ cookies: { douyin: cookie }, request: { adapter } }).douyin.fetcher.parseWork(options)

for (const name of UIFID_COOKIE_NAMES) {
  test(`Douyin sends normalized Cookie and extracts ${name} through the public fetcher`, async () => {
    const cookie = `${name}="test-id"\r\nmsToken='test-token'\n__kkk_guest_douyin_web_id=7000000000000000001`
    const result = await fetchWork(async config => {
      const query = new URL(config.url!).searchParams
      assert.equal(query.get('uifid'), 'test-id')
      assert.equal(query.get('msToken'), 'test-token')
      assert.equal(query.get('webid'), '7000000000000000001')
      assert.equal(config.headers.get('Cookie'), `${name}=test-id; msToken=test-token${name === 'UIFID_TEMP' ? '; UIFID=test-id' : ''}`)
      return { config, data: work, headers: {}, status: 200, statusText: 'OK' }
    }, cookie)
    assert.equal(result.success, true)
    assert.match(result.data.aweme_detail.desc, /验证码/)
  })
}

test('Douyin omits missing uifid, falls back to msToken and signs with the sent User-Agent', async t => {
  const token = t.mock.method(douyinSign, 'Mstoken', () => 'generated')
  const sign = t.mock.method(douyinSign, 'AB', () => 'test-signature')
  const userAgent = 'Mozilla/5.0 Chrome/142.0.0.0 Safari/537.36'
  const result = await createAmagiClient({ cookies: { douyin: 'UIFID=ignored' } }).douyin.fetcher.parseWork(options, {
    headers: { 'user-agent': `${userAgent} Edg/142.0.0.0`, cookie: 'ttwid="override"' },
    adapter: async config => {
      const query = new URL(config.url!).searchParams
      assert.equal(query.has('uifid'), false)
      assert.equal(query.get('msToken'), 'generated')
      assert.equal(config.headers.get('User-Agent'), userAgent)
      assert.equal(config.headers.get('Cookie'), 'ttwid=override')
      assert.equal(sign.mock.calls[0].arguments[1], userAgent)
      assert.deepEqual(token.mock.calls[0].arguments, [184])
      return { config, data: work, headers: {}, status: 200, statusText: 'OK' }
    }
  })
  assert.equal(result.success, true)
})

for (const reason of ['uifid not found', 'signature not found', 'sign invalid', 'sign expired', 'request blocked']) {
  test(`Douyin preserves Argus HTTP 403: ${reason}`, async () => {
    let requests = 0
    const result = await fetchWork(async config => {
      requests++
      return { config, data: `Blocked by ArgusSecurityPlugin: ${reason}`, headers: {}, status: 403, statusText: 'Forbidden' }
    })
    const general = reason === 'request blocked'
    assert.equal(requests, 1)
    assert.equal(result.success, false)
    assert.equal(result.code, 403)
    assert.match(result.message, general ? /Argus 风控拦截/ : new RegExp(`签名拒绝.*${reason}`))
    assert.equal(result.error.amagiError.reason, general ? 'risk_control' : 'signature_rejected')
  })
}

test('Douyin attributes status 10000 with non-empty verify config to risk control', async () => {
  for (const challenge of ['{"verify":true}', '', ' ']) {
    const result = await fetchWork(async config => ({
      config, data: { status_code: 10000, verify_center_decision_conf: challenge },
      headers: {}, status: 200, statusText: 'OK'
    }))
    assert.equal(result.success, false)
    if (challenge.trim()) {
      assert.equal(result.code, 10000)
      assert.match(result.message, /人机验证风控/)
      assert.equal(result.error.amagiError.reason, 'risk_control')
    } else {
      assert.doesNotMatch(result.message, /人机验证风控/)
    }
  }
})
