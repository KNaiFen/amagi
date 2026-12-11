import assert from 'node:assert/strict'
import test from 'node:test'

import { AxiosError, type AxiosAdapter } from 'axios'

import { createAmagiClient } from '../src'

const adapterFor = (data: unknown): AxiosAdapter => async config => ({
  config, data, headers: {}, status: 200, statusText: 'OK'
})

const fetchVideo = (adapter: AxiosAdapter) =>
  createAmagiClient({ request: { adapter } }).bilibili.fetcher.fetchVideoInfo({ bvid: 'BV17x411w7KC', typeMode: 'strict' })

test('Bilibili -412 is returned after one request with its risk control message', async () => {
  let requests = 0
  const respond = adapterFor({ code: -412, data: null })
  const result = await fetchVideo(config => {
    requests++
    return respond(config)
  })

  assert.equal(requests, 1)
  assert.equal(result.success, false)
  assert.equal(result.code, -412)
  assert.match(result.message, /请求被拦截.*风控/)
})

for (const [name, data] of Object.entries({
  null: null,
  undefined,
  string: 'not an object',
  'null payload': { code: 0, data: null },
  'empty payload': { code: 0, result: {} }
})) {
  test(`Bilibili reports a structured failure for ${name}`, async () => {
    const result = await fetchVideo(adapterFor(data))
    assert.equal(result.success, false)
    assert.notEqual(result.code, 0)
    assert.match(result.message, /获取响应数据失败/)
    assert.match(JSON.stringify(result.error), /videoInfo/)
  })
}

test('network errors retain the transport code and use the platform method as request type', async () => {
  const result = await fetchVideo(async config => {
    throw new AxiosError('invalid adapter option', AxiosError.ERR_BAD_OPTION, config)
  })
  assert.equal(result.success, false)
  assert.equal(result.code, 500)
  assert.match(result.message, /invalid adapter option/)
  assert.match(JSON.stringify(result.error), /"requestType":"videoInfo"/)
  assert.match(JSON.stringify(result.error), /"responseCode":"ERR_BAD_OPTION"/)
})

test('thrown errors and non-Error values return structured failures', async () => {
  for (const [cause, message] of [[new Error('adapter crashed'), 'adapter crashed'], [null, '未知错误']] as const) {
    const result = await fetchVideo(async () => { throw cause })
    assert.equal(result.success, false)
    assert.equal(result.code, 500)
    assert.equal(result.message, message)
    assert.match(JSON.stringify(result.error), /"requestType":"videoInfo"/)
  }
})

test('Douyin parseWork still uses the shared work detail endpoint and reports filtered content', async () => {
  const data = { status_code: 0, aweme_detail: { aweme_id: '7657916175708779685' } }
  const respond = adapterFor(data)
  const client = createAmagiClient({
    request: { adapter: config => {
      assert.match(config.url ?? '', /aweme\/v1\/web\/aweme\/detail/)
      return respond(config)
    } }
  })
  const options = { aweme_id: data.aweme_detail.aweme_id, typeMode: 'strict' } as const
  const result = await client.douyin.fetcher.parseWork(options)
  assert.equal(result.success, true)
  assert.equal(result.data.aweme_detail.aweme_id, options.aweme_id)

  const filtered = await client.douyin.fetcher.parseWork(options, {
    adapter: adapterFor({ filter_detail: { filter_reason: '作品已下架' } })
  })
  assert.equal(filtered.success, false)
  assert.match(JSON.stringify(filtered.error), /作品已下架/)
})

test('Kuaishou result 2 is still reported as a failed request', async () => {
  const client = createAmagiClient({ request: { adapter: adapterFor({ result: 2 }) } })
  const result = await client.kuaishou.fetcher.fetchVideoWork({ photoId: 'photo-1', typeMode: 'strict' })
  assert.equal(result.success, false)
  assert.match(JSON.stringify(result.error), /接口返回内容为空/)
})
