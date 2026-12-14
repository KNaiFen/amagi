/**
 * 小红书 Fetcher 内部通用逻辑
 * @module fetchers/xiaohongshu/internal
 */

import { emitApiError, emitApiSuccess } from 'amagi/model/events'
import { isRequestError } from 'amagi/model/request-error'
import { XiaohongshuDataOptionsMap } from 'amagi/types'
import { createErrorResponse, createSuccessResponse, Result, validateXiaohongshuParams } from 'amagi/validation'

import { XiaohongshuData } from '../../../platform/xiaohongshu/getdata'
import type { FetcherConfig } from '../types'

/**
 * 小红书 API 内部调用函数
 * @internal
 * @param methodType - 方法类型
 * @param options - 请求参数
 * @param config - 配置项 (cookie, requestConfig)
 * @returns Promise<Result<T>>
 */
export async function fetchXiaohongshuInternal<T extends keyof XiaohongshuDataOptionsMap> (
  methodType: T,
  options: Omit<XiaohongshuDataOptionsMap[T]['opt'], 'methodType'>,
  config: FetcherConfig
): Promise<Result<XiaohongshuDataOptionsMap[T]['data']>> {
  const startTime = Date.now()
  try {
    const validatedParams = validateXiaohongshuParams(methodType, options)
    const apiParams = { ...validatedParams } as XiaohongshuDataOptionsMap[T]['opt']
    const rawData = await XiaohongshuData(apiParams, config.cookie, config.requestConfig)
    const duration = Date.now() - startTime

    if (isRequestError(rawData)) {
      emitApiError({
        platform: 'xiaohongshu',
        methodType,
        errorCode: rawData.code,
        errorMessage: rawData.amagiMessage,
        url: undefined,
        duration
      })
      const error = { ...rawData.amagiError, ...rawData }
      return createErrorResponse(error, rawData.amagiMessage, typeof rawData.code === 'number' ? rawData.code : 500)
    }

    const result = createSuccessResponse(rawData as XiaohongshuDataOptionsMap[T]['data'], '获取成功', 200)
    emitApiSuccess({ platform: 'xiaohongshu', methodType, response: result, statusCode: 200, duration })
    return result
  } catch (error) {
    const duration = Date.now() - startTime
    const errorMessage = error instanceof Error ? error.message : '未知错误'
    emitApiError({
      platform: 'xiaohongshu',
      methodType,
      errorMessage,
      duration
    })
    throw new Error(`小红书数据获取失败: ${errorMessage}`)
  }
}
