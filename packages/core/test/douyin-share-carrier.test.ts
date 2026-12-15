import assert from 'node:assert/strict'
import test from 'node:test'

import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'

import { createAmagiClient, douyinFetcher, extractDouyinShareTarget, extractDouyinWorkId } from '../src'

const response = (data: unknown, status = 200): AxiosAdapter => async config => ({
  config, data: JSON.stringify(data), status, statusText: '', headers: {}
})

test('anonymous bound and unbound fetchers isolate global defaults and whitelist request options', async t => {
  const defaults = axios.defaults
  const state = { headers: defaults.headers, params: defaults.params, auth: defaults.auth, transformResponse: defaults.transformResponse }
  t.after(() => Object.assign(defaults, state))
  defaults.headers = {
    ...state.headers,
    common: { ...state.headers.common, Cookie: 'global-common', Authorization: 'global-auth' },
    get: { ...state.headers.get, Cookie: 'global-get', 'X-Global-Header': 'global-get' }
  }
  defaults.params = { polluted: true }
  defaults.auth = { username: 'global-user', password: 'global-password' }
  defaults.transformResponse = [() => { throw new Error('unexpected global transform') }]

  const calls: InternalAxiosRequestConfig[] = []
  const adapter: AxiosAdapter = async config => {
    calls.push(config)
    const settings = config.url!.includes('/share/settings/')
    return response(settings ? { status_code: 0, command_patterns: ['(code)'] }
      : { status_code: 0, data: { schema: 'aweme://detail/42' } })(config)
  }
  const request = {
    headers: { Cookie: 'external-cookie', Authorization: 'external-auth' },
    params: { external: true }, auth: { username: 'external-user', password: 'external-password' },
    transformResponse: [() => { throw new Error('unexpected external transform') }],
    maxRedirects: 17, timeout: 900, adapter
  }
  const bound = createAmagiClient({ cookies: { douyin: 'bound-cookie' }, request }).douyin.fetcher
  for (const [fetcher, config] of [[bound, undefined], [douyinFetcher, request]] as const) {
    assert.equal((await fetcher.fetchShareSettings(config)).success, true)
    assert.equal((await fetcher.fetchShareCarrierParse({ code_info: ' C+&中 ' }, config)).success, true)
  }
  assert.equal(calls.length, 4)
  for (const [index, config] of calls.entries()) {
    const url = new URL(config.url!)
    assert.equal(url.origin, 'https://aweme.snssdk.com')
    assert.equal(url.pathname, index % 2 ? '/aweme/share/carrier/parse/' : '/aweme/v2/platform/share/settings/')
    assert.deepEqual(Object.fromEntries(url.searchParams), index % 2
      ? { aid: '1128', carrier_type: '3', code_info: 'C+&中', source_from: '' }
      : { aid: '1128' })
    assert.deepEqual(Object.keys(config.headers.toJSON()).sort(), ['Accept', 'User-Agent'])
    assert.equal(config.params, undefined)
    assert.equal(config.auth, undefined)
    assert.equal(config.maxRedirects, 0)
    assert.equal(config.timeout, 900)
  }
})

test('empty schema is a distinct not_found result, while HTTP, network and invalid responses are failures', async () => {
  const options = { code_info: 'command-not-to-log' }
  for (const data of [{}, { schema: null }, { schema: ' ' }]) {
    const result = await douyinFetcher.fetchShareCarrierParse(options, {
      adapter: response({ status_code: 0, data })
    })
    assert.equal(result.success, false)
    assert.equal(result.code, 404)
    assert.equal(result.error.amagiError.reason, 'not_found')
    assert.doesNotMatch(JSON.stringify(result), /command-not-to-log/)
  }
  for (const adapter of [
    response({ status_code: 0, data: {} }, 404),
    response({ status_code: 0, data: {} }, 302),
    response({ status_code: 1, data: {} }),
    response({ status_code: 0, data: [] }),
    response({ status_code: 0, data: { schema: 123 } }),
    async () => { throw new Error('command-not-to-log') }
  ]) {
    const result = await douyinFetcher.fetchShareCarrierParse(options, { adapter })
    assert.equal(result.success, false)
    assert.notEqual(result.error.amagiError.reason, 'not_found')
    assert.doesNotMatch(JSON.stringify(result), /command-not-to-log/)
  }
  const blank = await douyinFetcher.fetchShareCarrierParse({ code_info: '  ' }, { adapter: response({}) })
  assert.equal(blank.code, 400)
  const data = { schema: 'aweme://detail/42', share_scene: 'long_article' }
  const success = await douyinFetcher.fetchShareCarrierParse(options, { adapter: response({ status_code: 0, data }) })
  assert.equal(success.success, true)
  assert.deepEqual(success.data, data)
})

test('settings require zero status and a string array, with a null or absent array treated as empty', async () => {
  for (const command_patterns of [null, undefined, ['(ABC)']]) {
    const result = await douyinFetcher.fetchShareSettings({ adapter: response({ status_code: 0, command_patterns }) })
    assert.equal(result.success, true)
    assert.deepEqual(result.data.command_patterns, command_patterns ?? [])
  }
  for (const adapter of [
    response({ status_code: 4, command_patterns: [] }),
    response({ status_code: 0, command_patterns: [42] }),
    response({ status_code: 0, command_patterns: [] }, 500)
  ]) {
    assert.equal((await douyinFetcher.fetchShareSettings({ adapter })).success, false)
  }
})

test('recognized app paths and official HTTPS routes produce canonical work and collection URLs', () => {
  for (const [source, route, scene] of [
    ['aweme://aweme/detail/42', 'video'],
    ['snssdk1128://detail?item_id=42', 'article', 'long_article'],
    ['aweme://video/detail?aweme_id=42', 'video', 'long_article'],
    ['aweme://article/detail/42', 'article'],
    ['aweme://note/detail?aweme_id=42', 'note'],
    ['snssdk1128://slides/detail/42', 'slides'],
    ['aweme://mix/detail?mix_id=42', 'collection'],
    ['aweme://playlet/detail/42', 'collection'],
    ['https://www.iesdouyin.com/share/article/42/', 'article'],
    ['https://douyin.com/discover/?modal_id=42', 'video'],
    ['https://www.douyin.com/share/playlet/detail/42', 'collection'],
    ['https://www.douyin.com/collection/42', 'collection']
  ]) {
    const isMix = route === 'collection'
    assert.deepEqual(extractDouyinShareTarget(source, scene), {
      canonicalUrl: 'https://www.douyin.com/' + route + '/42', kind: isMix ? 'mix' : 'work', id: '42'
    })
    assert.equal(extractDouyinWorkId(source), isMix ? null : '42')
  }
})

test('share target rejects credentials, explicit ports, lookalike hosts, unknown routes and conflicting IDs', () => {
  for (const source of [
    'https://user:pass@www.douyin.com/video/42',
    'https://www.douyin.com:443/video/42',
    'aweme://mix:123/detail/42',
    'https://www.douyin.com.evil.example/video/42',
    'http://www.douyin.com/video/42',
    'aweme://user/detail?item_id=42',
    'https://www.douyin.com/user/42?modal_id=42',
    'aweme://detail/42?item_id=43',
    'aweme://detail?item_id=42&item_id=43',
    'aweme://mix/detail/42?aweme_id=43',
    'aweme://detail/42?mix_id=43'
  ]) {
    assert.equal(extractDouyinShareTarget(source), null, source)
    assert.equal(extractDouyinWorkId(source), null, source)
  }
})
