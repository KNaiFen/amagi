import { emitLogWarn } from 'amagi/model/events'
import { fetchData, isNetworkErrorResult } from 'amagi/model/networks'
import { createRequestError, normalizeUnknownError, unwrapNetworkError } from 'amagi/model/request-error'
import { getKuaishouDefaultConfig } from 'amagi/platform/defaultConfigs'
import { RequestConfig } from 'amagi/server'
import { KuaishouDataOptionsMap } from 'amagi/types'
import { kuaishouAPIErrorCode } from 'amagi/types/NetworksConfigType'
import { AxiosRequestConfig } from 'axios'

/**
 * 快手数据获取模块
 *
 * 注意：为避免循环依赖，此文件直接从具体模块导入，而不是从平台 index 文件导入
 */
import { kuaishouApiUrls, type KuaishouGraphqlRequest } from './API'

/**
 * 快手数据获取函数
 * @param data - 请求数据参数
 * @param cookie - 用户Cookie
 * @param requestConfig - 外部请求配置（优先级最高）
 * @returns 返回快手数据
 */
export const KuaishouData = async <T extends keyof KuaishouDataOptionsMap> (
  data: KuaishouDataOptionsMap[T]['opt'],
  cookie?: string,
  requestConfig?: RequestConfig
) => {
  const defHeaders = getKuaishouDefaultConfig(cookie)['headers']

  const baseRequestConfig: AxiosRequestConfig = {
    method: 'POST',
    timeout: 10000,
    ...requestConfig,
    headers: {
      ...defHeaders,
      ...(requestConfig?.headers ?? {})
    }
  }

  /**
   * 执行一次快手 GraphQL 请求。
   *
   * @param type - 当前请求所属的方法类型
   * @param request - GraphQL 请求描述对象
   * @returns 原始响应或标准化错误对象
   */
  const fetchKuaishouGraphqlPayload = (
    type: string,
    request: KuaishouGraphqlRequest
  ) => {
    return GlobalGetData(type, {
      ...baseRequestConfig,
      url: request.url,
      data: request.body
    })
  }

  switch (data.methodType) {
    case 'videoWork': {
      return fetchKuaishouGraphqlPayload(
        data.methodType,
        kuaishouApiUrls.videoWork({ photoId: data.photoId })
      )
    }

    case 'comments': {
      return fetchKuaishouGraphqlPayload(
        data.methodType,
        kuaishouApiUrls.comments({ photoId: data.photoId })
      )
    }

    case 'emojiList': {
      return fetchKuaishouGraphqlPayload(
        data.methodType,
        kuaishouApiUrls.emojiList()
      )
    }

    default:
      emitLogWarn(`Unknown Kuaishou API method: "${(data as any).methodType}"`)
      return null
  }
}

/**
 * 快手底层数据请求函数。
 *
 * 负责执行单次网络请求，并将网络错误、空响应和 `result=2`
 * 这类平台错误统一归一化为 `ErrorDetail`。
 *
 * @param type - 当前请求所属的方法类型
 * @param options - 网络请求配置选项
 * @returns 请求成功时返回原始响应，否则返回 `ErrorDetail`
 */
const GlobalGetData = async (type: string, options: AxiosRequestConfig) => {
  const requestUrl = options.url ?? ''
  try {
    const result = await fetchData(options)
    if (isNetworkErrorResult(result)) return unwrapNetworkError(result, type)
    if (result && result.result !== 2) return result

    const amagiError = {
      errorDescription: '获取响应数据失败！接口返回内容为空！',
      requestType: type,
      requestUrl,
      requestBody: JSON.stringify(options.data)
    }
    const amagiMessage = '获取响应数据失败！原因：接口返回内容为空，你的快手ck可能已经失效！'
    emitLogWarn(amagiMessage, amagiError)
    return createRequestError(kuaishouAPIErrorCode.COOKIE, result, amagiError, amagiMessage)
  } catch (error) {
    return normalizeUnknownError(error, type, requestUrl)
  }
}
