import assert from 'node:assert/strict'
import test from 'node:test'

import { type AxiosAdapter, AxiosHeaders } from 'axios'

import { createAmagiClient, type NoteComments, type Result, type SubComments, xiaohongshuFetcher, xiaohongshuSign } from '../src'
import vectors from './fixtures/xhshow-vectors.json'

const cookie = `a1=${vectors['Xhshow.generateA1']}`
const options = { note_id: 'note-1', xsec_token: 'test-token', typeMode: 'strict' } as const
const subOptions = { ...options, root_comment_id: 'parent-1' }

const commentPage = (ids: string[], cursor: string, has_more: boolean) => ({
  code: 0, success: true, data: { comments: ids.map(id => ({ id })), cursor, has_more }
})
const empty = { code: 0, success: true, data: {} }

for (const status of [461, 471]) {
  for (const { label, body, headers, diagnostic } of [
    { label: 'object', body: empty, headers: {}, diagnostic: '' },
    { label: 'string', body: '<html><body>blocked</body></html>', headers: {}, diagnostic: '' },
    {
      label: 'valid verifytype', body: { ...empty, msg: '成功', detail: 'private-response-body' },
      headers: { verifytype: '301', verifyuuid: 'private-verify-uuid', 'set-cookie': 'private-cookie' },
      diagnostic: '，verifyType=301'
    },
    {
      label: 'mixed-case AxiosHeaders with array values', body: empty,
      headers: new AxiosHeaders({ VerifyType: [' 301 ', 'extra'] }), diagnostic: '，verifyType=301'
    },
    { label: 'invalid verifytype', body: empty, headers: { verifytype: '301/redact' }, diagnostic: '' },
    { label: 'overlong verifytype', body: empty, headers: { verifytype: 'a'.repeat(33) }, diagnostic: '' }
  ]) {
    test(`Xiaohongshu detail retains HTTP ${status} for ${label} without HTML fallback`, async () => {
      let requests = 0
      const adapter: AxiosAdapter = async config => {
        requests++
        assert.equal(config.method, 'post')
        assert.equal(config.headers.get('x-t')?.toString().length, 13)
        assert.match(String(config.headers.get('x-xray-traceid')), /^[a-f0-9]{32}$/)
        return { config, data: body, headers, status, statusText: 'Blocked' }
      }

      const client = createAmagiClient({ cookies: { xiaohongshu: cookie }, request: { adapter } })
      const result = await client.xiaohongshu.fetcher.fetchNoteDetail(options)
      assert.equal(requests, 1)
      assert.equal(result.success, false)
      assert.equal(result.code, status)
      assert.match(result.message, /小红书请求被风控拒绝/)
      assert.equal(result.message, `小红书请求被风控拒绝（HTTP ${status}${diagnostic}）`)
      assert.equal(result.error.amagiError.errorDescription, result.message)
      assert.equal(result.error.amagiError.reason, 'risk_control')
      assert.equal(result.error.amagiError.responseCode, String(status))
      assert.doesNotMatch(JSON.stringify(result), /private-response-body|private-verify-uuid|private-cookie/)
    })
  }
}

test('Xiaohongshu detail still falls back to HTML on an empty HTTP 200 note card', async () => {
  const urls: string[] = []
  const state = `{
    "NoteIds":new Set([]),
    "note":{"noteDetailMap":{"note-1":{"note":{"noteId":"note-1","title":"HTML 标题","desc": undefined}}}}
  }`
  const adapter: AxiosAdapter = async config => {
    urls.push(new URL(config.url!).pathname)
    const data = urls.length === 1 ? empty : `<html><script>window.__INITIAL_STATE__=${state}</script></html>`
    return { config, data, headers: {}, status: 200, statusText: 'OK' }
  }
  const result = await createAmagiClient({
    cookies: { xiaohongshu: cookie },
    request: { adapter }
  }).xiaohongshu.fetcher.fetchNoteDetail(options)
  assert.deepEqual(urls, ['/api/sns/web/v1/feed', '/discovery/item/note-1'])
  assert.equal(result.success, true)
  assert.equal(result.data.data.items[0].note_card.title, 'HTML 标题')
  assert.equal(result.data.data.items[0].note_card.desc, null)
})

const fetchers: Record<string, (adapter: AxiosAdapter, number?: number) => Promise<Result<NoteComments | SubComments>>> = {
  noteComments: (adapter, number) => createAmagiClient({
    cookies: { xiaohongshu: cookie },
    request: { adapter }
  }).xiaohongshu.fetcher.fetchNoteComments({ ...options, number }),
  subComments: (adapter, number) => xiaohongshuFetcher.fetchSubComments({ ...subOptions, number }, cookie, { adapter })
}

for (const [method, fetch] of Object.entries(fetchers)) {
  test(`${method}: omitting number only requests the first page`, async () => {
    let requests = 0
    const result = await fetch(async config => {
      requests++
      return { config, data: commentPage(['first'], 'next', true), headers: {}, status: 200, statusText: 'OK' }
    })
    assert.equal(requests, 1)
    assert.equal(result.success, true)
    assert.equal(result.data.data.cursor, 'next')
    assert.equal(result.data.data.has_more, true)
  })

  test(`${method}: requesting a target follows the cursor and merges pages`, async () => {
    const params: URLSearchParams[] = []
    const result = await fetch(async config => {
      params.push(new URL(config.url!).searchParams)
      const data = params.length === 1 ? commentPage(['first'], 'next', true) : commentPage(['second', 'third'], 'last', false)
      return { config, data, headers: {}, status: 200, statusText: 'OK' }
    }, 2)
    assert.deepEqual(params.map(query => query.get('cursor')), ['', 'next'])
    if (method === 'subComments') assert.deepEqual(params.map(query => query.get('num')), ['2', '1'])
    assert.equal(result.success, true)
    assert.deepEqual(result.data.data.comments.map(comment => comment.id), ['first', 'second'])
    assert.equal(result.data.data.cursor, 'last')
    assert.equal(result.data.data.has_more, false)
  })

  for (const failedStatus of [461, 471, 503]) {
    test(`${method}: HTTP ${failedStatus} on page two keeps the last successful cursor and comments`, async () => {
      const cursors: Array<string | null> = []
      const result = await fetch(async config => {
        cursors.push(new URL(config.url!).searchParams.get('cursor'))
        const first = cursors.length === 1
        return {
          config, headers: {}, status: first ? 200 : failedStatus, statusText: first ? 'OK' : 'Failed',
          data: first ? commentPage(['first'], 'next', true) : commentPage(['blocked'], 'skip-me', false)
        }
      }, 10)
      assert.deepEqual(cursors, ['', 'next'])
      assert.equal(result.success, true)
      assert.deepEqual(result.data.data.comments.map(comment => comment.id), ['first'])
      assert.equal(result.data.data.cursor, 'next')
      assert.equal(result.data.data.has_more, true)
    })
  }

  test(`${method}: first-page refusal retains the status and stops`, async () => {
    let requests = 0
    const result = await fetch(async config => {
      requests++
      return { config, data: empty, headers: {}, status: 471, statusText: 'Blocked' }
    }, 20)
    assert.equal(requests, 1)
    assert.equal(result.success, false)
    assert.equal(result.code, 471)
    assert.equal(result.error.amagiError.reason, 'risk_control')
  })
}

test('Xiaohongshu signs the wire query and sends trace headers on comment requests', async t => {
  const sign = t.mock.method(xiaohongshuSign, 'generateXSGet')
  const paths: string[] = []
  const adapter: AxiosAdapter = async config => {
    const url = new URL(config.url!)
    paths.push(url.pathname)
    const [path, a1, clientType, params] = sign.mock.calls.at(-1)!.arguments
    assert.equal(config.method, 'get')
    assert.equal(path, url.pathname)
    assert.equal(a1, vectors['Xhshow.generateA1'])
    assert.equal(clientType, 'xhs-pc-web')
    assert.deepEqual(Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)])), Object.fromEntries(url.searchParams))
    assert.equal(typeof config.headers.get('x-t'), 'string')
    assert.ok(config.headers.get('x-s-common'))
    assert.match(String(config.headers.get('x-b3-traceid')), /^[a-f0-9]{16}$/)
    assert.match(String(config.headers.get('x-xray-traceid')), /^[a-f0-9]{32}$/)
    if (paths.length === 2) {
      assert.deepEqual(Object.fromEntries(url.searchParams), {
        note_id: options.note_id, root_comment_id: subOptions.root_comment_id, num: '10', cursor: '',
        image_formats: 'jpg,webp,avif', top_comment_id: '', xsec_token: options.xsec_token
      })
    }
    return { config, data: commentPage([], '', false), headers: {}, status: 200, statusText: 'OK' }
  }
  const { fetcher } = createAmagiClient({ cookies: { xiaohongshu: cookie }, request: { adapter } }).xiaohongshu
  assert.equal((await fetcher.fetchNoteComments({ ...options, cursor: '带空格 +' })).success, true)
  assert.equal((await fetcher.fetchSubComments(subOptions)).success, true)
  assert.deepEqual(paths, ['/api/sns/web/v2/comment/page', '/api/sns/web/v2/comment/sub/page'])
})

test('Xiaohongshu rejects invalid comment targets without issuing a request', async () => {
  let requests = 0
  const adapter: AxiosAdapter = async () => { requests++; throw new Error('unexpected request') }
  for (const fetch of Object.values(fetchers)) {
    for (const number of [0, 1.5, 501]) await assert.rejects(fetch(adapter, number), /number/)
  }
  assert.equal(requests, 0)
})
