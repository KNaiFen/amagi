import assert from 'node:assert/strict'
import test from 'node:test'

import type { RequestConfig } from '../src/server'
import {
  mergeRequestConfig,
  normalizeClientRequestConfig
} from '../src/server/request-config'

test('normalizeClientRequestConfig defaults proxy to false', () => {
  const normalized = normalizeClientRequestConfig({
    headers: {
      'User-Agent': 'UnitTest/1.0'
    }
  })

  assert.equal(normalized.proxy, false)
  assert.equal(normalized.headers?.['User-Agent'], 'UnitTest/1.0')
})

test('mergeRequestConfig preserves base proxy false when override only changes headers', () => {
  const baseConfig: RequestConfig = {
    timeout: 30_000,
    proxy: false,
    headers: {
      'User-Agent': 'BaseUA/1.0',
      Referer: 'https://www.douyin.com/'
    }
  }

  const merged = mergeRequestConfig(baseConfig, {
    headers: {
      Referer: 'https://www.douyin.com/search/test'
    }
  })

  assert.equal(merged.proxy, false)
  assert.equal(merged.timeout, 30_000)
  assert.equal(merged.headers?.['User-Agent'], 'BaseUA/1.0')
  assert.equal(merged.headers?.Referer, 'https://www.douyin.com/search/test')
})
