/**
 * B站专栏相关 API
 * @module fetchers/bilibili/article
 */

import { RequestConfig } from 'amagi/server'
import { BilibiliReturnTypeMap } from 'amagi/types/ReturnDataType/Bilibili'
import { Result } from 'amagi/validation'

import type { BilibiliArticleOptions, ConditionalReturnType, TypeMode } from '../types'
import { fetchBilibiliInternal } from './internal'

/**
 * 获取B站专栏正文内容
 * @param options - 专栏参数
 * @param options.id - 专栏文章 ID (cvid)
 * @param cookie - B站 Cookie (可选)
 * @param requestConfig - 请求配置 (可选)
 * @returns 专栏正文 HTML 内容
 * @example
 * ```typescript
 * const result = await fetchArticleContent({ id: 12345 }, cookie)
 * console.log(result.data) // 文章 HTML 内容
 * ```
 */
export async function fetchArticleContent<M extends TypeMode = 'loose'> (
  options: BilibiliArticleOptions,
  cookie?: string,
  requestConfig?: RequestConfig
): Promise<Result<ConditionalReturnType<BilibiliReturnTypeMap['articleContent'], M>>> {
  return fetchBilibiliInternal('articleContent', options, { cookie, requestConfig })
}

/**
 * 获取B站专栏文章基本信息
 * @param options - 专栏参数
 * @param options.id - 专栏文章 ID (cvid)
 * @param cookie - B站 Cookie (可选)
 * @param requestConfig - 请求配置 (可选)
 * @returns 专栏文章基本信息
 * @example
 * ```typescript
 * const result = await fetchArticleInfo({ id: 12345 }, cookie)
 * console.log(result.data.title) // 文章标题
 * ```
 */
export async function fetchArticleInfo<M extends TypeMode = 'loose'> (
  options: BilibiliArticleOptions,
  cookie?: string,
  requestConfig?: RequestConfig
): Promise<Result<ConditionalReturnType<BilibiliReturnTypeMap['articleInfo'], M>>> {
  return fetchBilibiliInternal('articleInfo', options, { cookie, requestConfig })
}
