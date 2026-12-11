import { emitLogError, emitLogWarn } from 'amagi/model/events'
import { fetchData, isNetworkErrorResult } from 'amagi/model/networks'
import { createRequestError, normalizeUnknownError, unwrapNetworkError } from 'amagi/model/request-error'
import { getXiaohongshuDefaultConfig } from 'amagi/platform/defaultConfigs'
import { RequestConfig } from 'amagi/server'
import { XiaohongshuDataOptionsMap } from 'amagi/types'
import { xiaohongshuAPIErrorCode } from 'amagi/types/NetworksConfigType'
import { extractXiaohongshuNoteDetailFromHtml } from 'amagi/validation/utils'
import { AxiosRequestConfig } from 'axios'

import { createXiaohongshuApiUrls } from './API'
import { xiaohongshuSign } from './sign'

const hasXiaohongshuNoteCard = (value: any): boolean => {
  return Boolean(value?.data?.items?.[0]?.note_card)
}

const buildXiaohongshuNoteDetailPageUrl = (noteId: string, xsecToken: string): string => {
  return `https://www.xiaohongshu.com/discovery/item/${noteId}?xsec_token=${encodeURIComponent(xsecToken)}`
}

/**
 * 小红书数据获取函数
 * @param data - 请求数据参数
 * @param cookie - 用户Cookie
 * @param requestConfig - 外部请求配置
 * @returns 返回小红书数据
 */
export const XiaohongshuData = async <T extends keyof XiaohongshuDataOptionsMap> (
  data: XiaohongshuDataOptionsMap[T]['opt'],
  cookie?: string,
  requestConfig?: RequestConfig
) => {
  const defHeaders = getXiaohongshuDefaultConfig(cookie, requestConfig)['headers']

  const baseRequestConfig: AxiosRequestConfig = {
    method: 'POST',
    timeout: 10000,
    ...requestConfig,
    headers: {
      ...defHeaders,
      ...(requestConfig?.headers ?? {})
    }
  }

  const xiaohongshuApiUrls = createXiaohongshuApiUrls()

  switch (data.methodType) {

    case 'noteDetail': {
      const noteData = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: xiaohongshuApiUrls.noteDetail(data).Url,
        data: xiaohongshuApiUrls.noteDetail(data).Body,
        headers: {
          ...baseRequestConfig.headers,
          'x-s': xiaohongshuSign.generateXSPost(
            xiaohongshuApiUrls.noteDetail(data).apiPath,
            xiaohongshuSign.extractA1FromCookie(cookie ?? ''),
            'xhs-pc-web',
            xiaohongshuApiUrls.noteDetail(data).Body
          ),
          'x-s-common': xiaohongshuSign.generateXSCommon(cookie ?? ''),
          'x-t': xiaohongshuSign.generateXT()
        }
      })

      if (hasXiaohongshuNoteCard(noteData)) {
        return noteData
      }

      emitLogWarn(`[Xiaohongshu] noteDetail API returned empty note_card for ${data.note_id}, falling back to HTML page`)
      const noteDetailHtml = await GlobalGetData(`${data.methodType}:html`, {
        ...baseRequestConfig,
        method: 'GET',
        url: buildXiaohongshuNoteDetailPageUrl(data.note_id, data.xsec_token),
        data: undefined,
        headers: {
          ...baseRequestConfig.headers,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: 'https://www.xiaohongshu.com/'
        }
      })

      if (typeof noteDetailHtml === 'string') {
        const htmlDetail = extractXiaohongshuNoteDetailFromHtml(noteDetailHtml, data.note_id, data.xsec_token)
        if (hasXiaohongshuNoteCard(htmlDetail)) {
          return htmlDetail
        }
      }

      return noteData
    }

    case 'noteComments': {
      const baseRequestConfig: AxiosRequestConfig = {
        method: 'GET',
        timeout: 10000,
        ...requestConfig,
        headers: {
          ...defHeaders,
          ...(requestConfig?.headers ?? {})
        }
      }

      const commentData = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: xiaohongshuApiUrls.noteComments(data).Url,
        headers: {
          ...baseRequestConfig.headers,
          'x-s': xiaohongshuSign.generateXSGet(
            xiaohongshuApiUrls.noteComments(data).apiPath,
            xiaohongshuSign.extractA1FromCookie(cookie ?? ''),
            'xhs-pc-web'
          ),
          'x-s-common': xiaohongshuSign.generateXSCommon(cookie ?? ''),
          'x-t': xiaohongshuSign.generateXT()
        }
      })
      return commentData
    }

    case 'emojiList': {
      const baseRequestConfig: AxiosRequestConfig = {
        method: 'GET',
        timeout: 10000,
        ...requestConfig,
        headers: {
          ...defHeaders,
          ...(requestConfig?.headers ?? {})
        }
      }

      const emojiListData = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: xiaohongshuApiUrls.emojiList(data).Url,
        headers: {
          ...baseRequestConfig.headers,
          'x-s': xiaohongshuSign.generateXSGet(
            xiaohongshuApiUrls.emojiList(data).apiPath,
            xiaohongshuSign.extractA1FromCookie(cookie ?? ''),
            'xhs-pc-web'
          ),
          'x-s-common': xiaohongshuSign.generateXSCommon(cookie ?? ''),
          'x-t': xiaohongshuSign.generateXT()
        }
      })
      return emojiListData
    }

    default:
      throw new Error(`Unknown Xiaohongshu API method: "${(data as any).methodType}"`)
  }
}

/**
 * 全局数据获取函数
 */
const GlobalGetData = async (methodType: string, config: AxiosRequestConfig) => {
  const requestUrl = config.url ?? ''
  try {
    const response = await fetchData(config)
    if (isNetworkErrorResult(response)) return unwrapNetworkError(response, methodType)
    if (typeof response === 'string' && /<html\b[^>]*>/i.test(response)) return response

    if (response?.code === 0) return response

    const errorDescription = 'API request failed: ' + (response?.data?.msg ?? response?.msg ?? 'Unknown error') + ', code: ' + response?.code
    emitLogError('Xiaohongshu API request failed [' + methodType + ']:', errorDescription)
    return createRequestError(xiaohongshuAPIErrorCode.ILLEGAL_REQUEST, null, {
      errorDescription, requestType: methodType, requestUrl
    })
  } catch (error) {
    return normalizeUnknownError(error, methodType, requestUrl)
  }
}
