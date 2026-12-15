/**
 * 抖音作品相关 API
 * @module fetchers/douyin/video
 */

import { RequestConfig } from 'amagi/server'
import { DouyinReturnTypeMap } from 'amagi/types/ReturnDataType/Douyin'
import { Result } from 'amagi/validation'

import type { ConditionalReturnType, DouyinDanmakuOptions, DouyinWorkOptions, TypeMode } from '../types'
import { fetchDouyinInternal } from './internal'
import type { DouyinMixAwemeOptions } from './types'

/**
 * 聚合解析抖音作品数据 (自动识别作品类型)
 * @param options - 作品参数
 * @param options.aweme_id - 作品 ID
 * @param cookie - 抖音 Cookie (可选)
 * @param requestConfig - 请求配置 (可选)
 * @returns 作品详细信息
 * @example
 * ```typescript
 * const result = await parseWork({ aweme_id: '7123456789' }, cookie)
 * console.log(result.data) // 自动解析的作品数据
 * ```
 */
export async function parseWork<M extends TypeMode = 'loose'> (
  options: DouyinWorkOptions,
  cookie?: string,
  requestConfig?: RequestConfig
): Promise<Result<ConditionalReturnType<DouyinReturnTypeMap['parseWork'], M>>> {
  return fetchDouyinInternal('parseWork', options, { cookie, requestConfig })
}

export async function fetchMixAweme<M extends TypeMode = 'loose'> (
  options: DouyinMixAwemeOptions,
  cookie?: string,
  requestConfig?: RequestConfig
): Promise<Result<ConditionalReturnType<DouyinReturnTypeMap['mixAweme'], M>>> {
  return fetchDouyinInternal('mixAweme', options, { cookie, requestConfig })
}

/**
 * 获取抖音视频弹幕数据
 * @param options - 弹幕参数
 * @param options.aweme_id - 作品 ID
 * @param cookie - 抖音 Cookie (可选)
 * @param requestConfig - 请求配置 (可选)
 * @returns 弹幕数据列表
 * @example
 * ```typescript
 * const result = await fetchDanmakuList({ aweme_id: '7123456789' }, cookie)
 * console.log(result.data) // 弹幕列表
 * ```
 */
export async function fetchDanmakuList<M extends TypeMode = 'loose'> (
  options: DouyinDanmakuOptions,
  cookie?: string,
  requestConfig?: RequestConfig
): Promise<Result<ConditionalReturnType<DouyinReturnTypeMap['danmakuList'], M>>> {
  return fetchDouyinInternal('danmakuList', options, { cookie, requestConfig })
}
