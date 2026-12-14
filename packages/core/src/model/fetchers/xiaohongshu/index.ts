/**
 * 小红书 Fetcher 模块入口
 * @module fetchers/xiaohongshu
 */

import { RequestConfig } from 'amagi/server'
import { mergeRequestConfig } from '../../../server/request-config'

import type {
  XiaohongshuCommentsOptions,
  XiaohongshuNoteDetailOptions,
  XiaohongshuSubCommentsOptions,
} from '../types'
import { fetchEmojiList } from './misc'
import { fetchNoteComments, fetchNoteDetail, fetchSubComments } from './note'

import type { IBoundXiaohongshuFetcher, IXiaohongshuFetcher } from './types'

// 导出所有 API 函数
export * from './misc'
export * from './note'

// 导出接口类型
export type { IBoundXiaohongshuFetcher, IXiaohongshuFetcher } from './types'

/**
 * 小红书数据获取器
 * 包含所有小红书 API 方法，调用时需要传递 cookie
 * @example
 * ```typescript
 * import { xiaohongshuFetcher } from '@ikenxuan/amagi'
 *
 * const result = await xiaohongshuFetcher.fetchNoteDetail({
 *   note_id: '691db851000000001e037279',
 *   xsec_token: 'xxx'
 * }, cookie)
 * ```
 */
export const xiaohongshuFetcher = {
  fetchNoteDetail,
  fetchNoteComments,
  fetchSubComments,
  fetchEmojiList
} as IXiaohongshuFetcher

/** 小红书 Fetcher 类型 */
export type XiaohongshuFetcher = typeof xiaohongshuFetcher

/**
 * 创建绑定了 Cookie 和请求配置的小红书 Fetcher
 * @param cookie - 小红书 Cookie
 * @param requestConfig - 请求配置 (可选)
 * @returns 绑定了 Cookie 的 Fetcher 对象，调用时无需传递 cookie
 * @example
 * ```typescript
 * const fetcher = createBoundXiaohongshuFetcher('your_cookie')
 * const result = await fetcher.fetchNoteDetail({
 *   note_id: '691db851000000001e037279',
 *   xsec_token: 'xxx'
 * })
 * ```
 */
export function createBoundXiaohongshuFetcher (
  cookie: string,
  requestConfig?: RequestConfig
): IBoundXiaohongshuFetcher {
  const resolveRequestConfig = (reqConfig?: RequestConfig) => mergeRequestConfig(requestConfig, reqConfig)

  return {
    fetchNoteDetail: (options: XiaohongshuNoteDetailOptions, reqConfig?: RequestConfig) =>
      fetchNoteDetail(options, cookie, resolveRequestConfig(reqConfig)),
    fetchNoteComments: (options: XiaohongshuCommentsOptions, reqConfig?: RequestConfig) =>
      fetchNoteComments(options, cookie, resolveRequestConfig(reqConfig)),
    fetchSubComments: (options: XiaohongshuSubCommentsOptions, reqConfig?: RequestConfig) =>
      fetchSubComments(options, cookie, resolveRequestConfig(reqConfig)),
    fetchEmojiList: (options, reqConfig?: RequestConfig) =>
      fetchEmojiList(options, cookie, resolveRequestConfig(reqConfig))
  }
}

/** 绑定 Cookie 的小红书 Fetcher 类型 */
export type BoundXiaohongshuFetcher = IBoundXiaohongshuFetcher
