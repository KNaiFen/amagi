/**
 * B站用户相关 API
 * @module fetchers/bilibili/user
 */

import { RequestConfig } from 'amagi/server'
import { BilibiliReturnTypeMap } from 'amagi/types/ReturnDataType/Bilibili'
import { Result } from 'amagi/validation'

import type { BilibiliUserOptions, ConditionalReturnType, TypeMode } from '../types'
import { fetchBilibiliInternal } from './internal'

/**
 * 获取B站用户名片信息
 * @param options - 用户参数
 * @param options.host_mid - 用户 UID
 * @param cookie - B站 Cookie (可选)
 * @param requestConfig - 请求配置 (可选)
 * @returns 用户名片信息
 * @example
 * ```typescript
 * const result = await fetchUserCard({ host_mid: 123456 }, cookie)
 * console.log(result.data.card.name) // 用户昵称
 * ```
 */
export async function fetchUserCard<M extends TypeMode = 'loose'> (
  options: BilibiliUserOptions,
  cookie?: string,
  requestConfig?: RequestConfig
): Promise<Result<ConditionalReturnType<BilibiliReturnTypeMap['userCard'], M>>> {
  return fetchBilibiliInternal('userCard', options, { cookie, requestConfig })
}

/**
 * 获取B站用户动态列表
 * @param options - 用户参数
 * @param options.host_mid - 用户 UID
 * @param cookie - B站 Cookie (可选)
 * @param requestConfig - 请求配置 (可选)
 * @returns 用户动态列表
 * @example
 * ```typescript
 * const result = await fetchUserDynamicList({ host_mid: 123456 }, cookie)
 * console.log(result.data.items) // 动态列表
 * ```
 */
export async function fetchUserDynamicList<M extends TypeMode = 'loose'> (
  options: BilibiliUserOptions,
  cookie?: string,
  requestConfig?: RequestConfig
): Promise<Result<ConditionalReturnType<BilibiliReturnTypeMap['userDynamicList'], M>>> {
  return fetchBilibiliInternal('userDynamicList', options, { cookie, requestConfig })
}
