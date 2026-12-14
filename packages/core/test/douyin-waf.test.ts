import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'

import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

import { douyinFetcher } from '../src/model/fetchers/douyin'
import {
  isDouyinWafChallengeHtml,
  mergeWafChallengeCookie,
  solveWafChallenge,
  WAF_CHALLENGE_COOKIE
} from '../src/platform/douyin/waf'

const buildSyntheticWafHtml = (answer: number, prefixHex = '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff') => {
  const prefix = Buffer.from(prefixHex, 'hex')
  const expect = createHash('sha256').update(prefix).update(String(answer), 'utf8').digest()
  const payload = {
    v: {
      a: prefix.toString('base64'),
      b: 1760000000,
      c: expect.toString('base64')
    },
    s: 'synthetic-sig'
  }
  const cs = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64')
  return `<!doctype html><html><script>var wci="${WAF_CHALLENGE_COOKIE}",cs="${cs}";</script></html>`
}

const getHeader = (headers: InternalAxiosRequestConfig['headers'], name: string): string | undefined => {
  if (!headers) return undefined
  if (typeof (headers as { get?: (key: string) => unknown }).get === 'function') {
    const value = (headers as { get: (key: string) => unknown }).get(name)
    return typeof value === 'string' ? value : undefined
  }
  const key = Object.keys(headers).find(entry => entry.toLowerCase() === name.toLowerCase())
  const value = key ? (headers as Record<string, unknown>)[key] : undefined
  return typeof value === 'string' ? value : undefined
}

test('solveWafChallenge solves high-iteration synthetic SHA-256 PoW and preserves payload fields', () => {
  const html = buildSyntheticWafHtml(1337)
  assert.equal(isDouyinWafChallengeHtml(html), true)

  const solved = solveWafChallenge(html)
  assert.ok(solved)

  const decoded = JSON.parse(Buffer.from(solved, 'base64').toString('utf8')) as {
    v: { a: string, b: number, c: string }
    s: string
    d: string
  }
  assert.equal(decoded.s, 'synthetic-sig')
  assert.equal(decoded.v.b, 1760000000)
  assert.equal(Buffer.from(decoded.d, 'base64').toString('utf8'), '1337')

  const recomputed = createHash('sha256')
    .update(Buffer.from(decoded.v.a, 'base64'))
    .update(Buffer.from(decoded.d, 'base64').toString('utf8'), 'utf8')
    .digest('hex')
  assert.equal(recomputed, Buffer.from(decoded.v.c, 'base64').toString('hex'))
})

test('solveWafChallenge ignores slider captcha pages and malformed HTML', () => {
  const sliderHtml = `<html>TTGCaptcha 验证码中间页 ${WAF_CHALLENGE_COOKIE} cs="e30="</html>`
  assert.equal(isDouyinWafChallengeHtml(sliderHtml), false)
  assert.equal(solveWafChallenge(sliderHtml), undefined)
  assert.equal(solveWafChallenge('<html>normal page</html>'), undefined)
  assert.equal(solveWafChallenge(`<html>${WAF_CHALLENGE_COOKIE} cs="not-json"</html>`), undefined)
})

test('mergeWafChallengeCookie appends or replaces _wafchallengeid without dropping existing cookies', () => {
  assert.equal(
    mergeWafChallengeCookie('ttwid=abc; UIFID=u1', 'val1'),
    'ttwid=abc; UIFID=u1; _wafchallengeid=val1'
  )
  assert.equal(
    mergeWafChallengeCookie('ttwid=abc; _wafchallengeid=old; UIFID=u1', 'val2'),
    'ttwid=abc; _wafchallengeid=val2; UIFID=u1'
  )
})

test('douyin fetcher solves WAF PoW HTML automatically and replays once with merged cookie', async () => {
  const wafHtml = buildSyntheticWafHtml(42)
  const observedCookies: string[] = []
  const adapter: AxiosAdapter = async (config) => {
    observedCookies.push(getHeader(config.headers, 'cookie') ?? '')
    if (observedCookies.length === 1) {
      return {
        data: wafHtml,
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'text/html' },
        config
      }
    }
    return {
      data: {
        status_code: 0,
        aweme_detail: { aweme_id: '7500000000000000001', desc: 'recovered' }
      },
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
      config
    }
  }

  const result = await douyinFetcher.parseWork(
    { aweme_id: '7500000000000000001', typeMode: 'strict' },
    'ttwid=guest123; UIFID_TEMP=uif999',
    { adapter }
  )

  assert.equal(observedCookies.length, 2)
  assert.match(observedCookies[0], /UIFID=uif999/)
  assert.doesNotMatch(observedCookies[0], /_wafchallengeid=/)
  assert.match(observedCookies[1], /ttwid=guest123/)
  assert.match(observedCookies[1], /_wafchallengeid=/)
  assert.equal(result.success, true)
  assert.equal(result.data.aweme_detail.desc, 'recovered')
})

test('douyin fetcher caps WAF PoW replay to at most once and returns structured risk error when challenge persists', async () => {
  const wafHtml = buildSyntheticWafHtml(7)
  let calls = 0
  const adapter: AxiosAdapter = async (config) => {
    calls++
    return {
      data: wafHtml,
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'text/html' },
      config
    }
  }

  const result = await douyinFetcher.parseWork(
    { aweme_id: '7500000000000000002', typeMode: 'strict' },
    'ttwid=guest123',
    { adapter }
  )

  assert.equal(calls, 2)
  assert.equal(result.success, false)
  assert.match(result.message, /WAF/)
  assert.equal((result.error as { amagiError?: { reason?: string } } | undefined)?.amagiError?.reason, 'risk_control')
})
