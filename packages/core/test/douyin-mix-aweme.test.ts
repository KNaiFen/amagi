import assert from 'node:assert/strict'
import test from 'node:test'

import type { AxiosAdapter } from 'axios'

import { createAmagiClient, douyinFetcher } from '../src'
import { DouyinMixAwemeParamsSchema } from '../src/validation/douyin'

const page = (ids: string[], cursor: number, has_more = 1) => ({
  status_code: 0, aweme_list: ids.map(aweme_id => ({ aweme_id, desc: 'page ' + cursor })), cursor, has_more
})

const mockPages = (...pages: unknown[]) => {
  const urls: URL[] = []
  const adapter: AxiosAdapter = async config => {
    const data = pages[urls.length]
    urls.push(new URL(config.url!))
    assert.ok(data, 'unexpected page request')
    if (data instanceof Error) throw data
    const status = typeof data === 'object' && 'httpStatus' in data ? Number(data.httpStatus) : 200
    return { config, status, statusText: 'OK', headers: {}, data }
  }
  return { urls, adapter, fetcher: createAmagiClient({ request: { adapter } }).douyin.fetcher }
}

test('mix uses the signed Web endpoint and returns the first occurrence of each work', async () => {
  const { urls, adapter } = mockPages(page(['1', '2'], 11), page(['2', '3'], 22), page(['4'], 33, 0))
  const result = await douyinFetcher.fetchMixAweme({ mix_id: ' 42 ', number: 4, cursor: 5, typeMode: 'strict' }, '', { adapter })
  assert.equal(result.success, true)
  assert.deepEqual(result.data.aweme_list, [
    { aweme_id: '1', desc: 'page 11' }, { aweme_id: '2', desc: 'page 11' },
    { aweme_id: '3', desc: 'page 22' }, { aweme_id: '4', desc: 'page 33' }
  ])
  assert.equal(result.data.has_more, 0)
  assert.deepEqual(urls.map(url => url.searchParams.get('cursor')), ['5', '11', '22'])
  assert.deepEqual(urls.map(url => url.searchParams.get('count')), ['4', '2', '1'])
  assert.ok(urls.every(url => url.origin === 'https://www.douyin.com' && url.pathname === '/aweme/v1/web/mix/aweme/' &&
    url.searchParams.get('mix_id') === '42' && url.searchParams.has('a_bogus')))
})

for (const [name, invalid] of Object.entries({
  transport: new Error('connection failed'),
  HTTP: { ...page(['2'], 2), httpStatus: 503 },
  business: { ...page(['2'], 2), status_code: 10 },
  malformed: { status_code: 0, aweme_list: {} }
})) {
  test('mix propagates a first-page ' + name + ' failure and preserves data on a later failure', async () => {
    const first = mockPages(invalid)
    const failure = await first.fetcher.fetchMixAweme({ mix_id: '42', typeMode: 'strict' })
    assert.equal(failure.success, false)
    assert.equal(first.urls.length, 1)

    const partial = mockPages(page(['1'], 1), invalid)
    const result = await partial.fetcher.fetchMixAweme({ mix_id: '42', typeMode: 'strict' })
    assert.equal(result.success, true)
    assert.deepEqual(result.data.aweme_list.map(item => item.aweme_id), ['1'])
    assert.equal(result.data.cursor, 1)
    assert.equal(result.data.incomplete, true)
    assert.equal(partial.urls.length, 2)
  })
}

test('mix stops on a repeated cursor or an empty page and caps paging at 15 requests', async () => {
  for (const second of [page(['2'], 6), page([], 7)]) {
    const { urls, fetcher } = mockPages(page(['1'], 6), second)
    assert.equal((await fetcher.fetchMixAweme({ mix_id: '42' })).success, true)
    assert.equal(urls.length, 2)
    assert.equal(urls[0].searchParams.get('count'), '20')
  }
  const { urls, fetcher } = mockPages(...Array.from({ length: 15 }, (_, i) => page([String(i)], i + 1)))
  const result = await fetcher.fetchMixAweme({ mix_id: '42', number: 200, typeMode: 'strict' })
  assert.equal(result.success, true)
  assert.equal(urls.length, 15)
  assert.equal(result.data.aweme_list.length, 15)
  assert.equal(result.data.has_more, 1)
})

test('mix validates trim, positive integer count and nonnegative integer cursor', () => {
  const params = { methodType: 'mixAweme', mix_id: '42' }
  assert.equal(DouyinMixAwemeParamsSchema.parse({ ...params, mix_id: ' 42 ', cursor: 0 }).mix_id, '42')
  for (const input of [{ mix_id: ' ' }, { number: 0 }, { number: 1.5 }, { cursor: -1 }, { cursor: 0.1 }]) {
    assert.equal(DouyinMixAwemeParamsSchema.safeParse({ ...params, ...input }).success, false)
  }
})
