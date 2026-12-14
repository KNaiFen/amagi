import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout } from 'node:timers/promises'

import type { AxiosAdapter } from 'axios'

import { createAmagiClient, DANMAKU_MAX_DURATION_MS } from '../src'
import { DouyinData } from '../src/platform/douyin/getdata'
import { DouyinDanmakuParamsSchema } from '../src/validation/douyin'

const aweme_id = '1234567890'

test('danmaku rejects durations over seven days before either entry point issues a request', async () => {
  let requests = 0
  const adapter: AxiosAdapter = async () => {
    requests++
    throw new Error('unexpected request')
  }
  const options = { methodType: 'danmakuList', aweme_id, duration: DANMAKU_MAX_DURATION_MS } as const
  assert.equal(DouyinDanmakuParamsSchema.safeParse(options).success, true)

  const tooLong = { ...options, duration: DANMAKU_MAX_DURATION_MS + 1 }
  const client = createAmagiClient({ request: { adapter } })
  await assert.rejects(client.douyin.fetcher.fetchDanmakuList(tooLong), /7 天/)
  await assert.rejects(DouyinData(tooLong, undefined, { adapter }), /7 天/)
  assert.equal(requests, 0)
})

test('danmaku requests at most ten segments concurrently and merges the surviving segments in order', async () => {
  const segmentSize = 32_000
  const segmentCount = 13
  const duration = (segmentCount - 1) * segmentSize + 11
  const ranges: Array<[number, number]> = []
  let inFlight = 0
  let peak = 0
  const adapter: AxiosAdapter = async config => {
    const params = new URL(config.url!).searchParams
    const start = Number(params.get('start_time'))
    const end = Number(params.get('end_time'))
    const index = start / segmentSize
    ranges.push([start, end])
    peak = Math.max(peak, ++inFlight)
    try {
      // 后面的段先返回。相同 offset 的弹幕仍应保留原分段顺序。
      await setTimeout((segmentCount - index) * 2)
      if (index === 3) throw new Error('segment failed')
      return {
        config, status: 200, statusText: 'OK', headers: {},
        data: {
          status_code: 0,
          extra: { logid: String(index) },
          log_pb: { impr_id: String(index) },
          danmaku_list: [
            { danmaku_id: 'tie-' + index, offset_time: 1 },
            { danmaku_id: 'sorted-' + index, offset_time: segmentCount - index + 1 }
          ]
        }
      }
    } finally {
      inFlight--
    }
  }

  const client = createAmagiClient({ request: { adapter } })
  const result = await client.douyin.fetcher.fetchDanmakuList({ aweme_id, duration, typeMode: 'strict' })
  assert.equal(result.success, true)
  assert.equal(peak, 10)
  const indices = Array.from({ length: segmentCount }, (_, index) => index)
  assert.deepEqual(ranges, indices.map(index => [index * segmentSize, Math.min((index + 1) * segmentSize, duration)]))
  assert.equal(result.data.total, 24)
  assert.deepEqual(result.data.extra, { logid: '0' })
  assert.deepEqual(result.data.log_pb, { impr_id: '0' })
  const surviving = indices.filter(index => index !== 3)
  assert.deepEqual(result.data.danmaku_list.map(item => item.danmaku_id), [
    ...surviving.map(index => 'tie-' + index),
    ...surviving.toReversed().map(index => 'sorted-' + index)
  ])
})
