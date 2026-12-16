import { emitLogError, emitLogWarn } from 'amagi/model/events'
import { fetchResponse, isNetworkErrorResult } from 'amagi/model/networks'
import { createRequestError, isRequestError, normalizeUnknownError, unwrapNetworkError } from 'amagi/model/request-error'
import { getXiaohongshuDefaultConfig } from 'amagi/platform/defaultConfigs'
import { RequestConfig } from 'amagi/server'
import type { NoteComments, OneNote, SubComments, XiaohongshuDataOptionsMap, XiaohongshuEmojiList } from 'amagi/types'
import { xiaohongshuAPIErrorCode } from 'amagi/types/NetworksConfigType'
import { extractXiaohongshuNoteDetailFromHtml } from 'amagi/validation/utils'
import { AxiosRequestConfig } from 'axios'

import { createXiaohongshuApiUrls } from './API'
import { xiaohongshuSign } from './sign'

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
  const a1 = xiaohongshuSign.extractA1FromCookie(cookie ?? '')
  const signedHeaders = () => ({
    'x-s-common': xiaohongshuSign.generateXSCommon(cookie ?? ''),
    'x-t': String(xiaohongshuSign.generateXT()),
    'x-xray-traceid': xiaohongshuSign.generateXrayTraceid()
  })

  switch (data.methodType) {

    case 'noteDetail': {
      const { apiPath, Url, Body } = xiaohongshuApiUrls.noteDetail(data)
      const noteData = await GlobalGetData<OneNote>(data.methodType, {
        ...baseRequestConfig,
        url: Url,
        data: Body,
        headers: {
          ...baseRequestConfig.headers,
          ...signedHeaders(),
          'x-s': xiaohongshuSign.generateXSPost(apiPath, a1, 'xhs-pc-web', Body)
        }
      })

      if (isRequestError(noteData) ? noteData.amagiError.reason === 'risk_control' : noteData.data?.items?.[0]?.note_card) {
        return noteData
      }

      emitLogWarn(`[Xiaohongshu] noteDetail API returned empty note_card for ${data.note_id}, falling back to HTML page`)
      const noteDetailHtml = await GlobalGetData<string>('noteDetail:html', {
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
        if (htmlDetail?.data.items?.[0]?.note_card) {
          return htmlDetail
        }
      } else if (noteDetailHtml.amagiError.reason === 'risk_control') {
        return noteDetailHtml
      }

      return noteData
    }

    case 'noteComments':
    case 'subComments': {
      const fetchPage = (cursor: string, number?: number) => {
        const { apiPath, Url, signParams } = data.methodType === 'subComments'
          ? xiaohongshuApiUrls.subComments({ ...data, cursor, number })
          : xiaohongshuApiUrls.noteComments({ ...data, cursor, number })

        return GlobalGetData<NoteComments | SubComments>(data.methodType, {
          ...baseRequestConfig,
          method: 'GET',
          url: Url,
          headers: {
            ...baseRequestConfig.headers,
            ...signedHeaders(),
            'x-s': xiaohongshuSign.generateXSGet(apiPath, a1, 'xhs-pc-web', signParams),
            'x-b3-traceid': xiaohongshuSign.generateXB3Traceid()
          }
        })
      }

      let page = await fetchPage(data.cursor ?? '', data.number)
      if (isRequestError(page) || data.number === undefined) return page

      const comments = [...page.data.comments]
      const requestedCursors = new Set([data.cursor ?? ''])
      while (comments.length < data.number && page.data.has_more === true &&
        page.data.cursor && !requestedCursors.has(page.data.cursor)) {
        requestedCursors.add(page.data.cursor)
        const nextPage = await fetchPage(page.data.cursor, data.number - comments.length)
        if (isRequestError(nextPage)) break
        comments.push(...nextPage.data.comments)
        page = nextPage
      }

      return { ...page, data: { ...page.data, comments: comments.slice(0, data.number) } }
    }

    case 'emojiList': {
      const { apiPath, Url, signParams } = xiaohongshuApiUrls.emojiList(data)
      return GlobalGetData<XiaohongshuEmojiList>(data.methodType, {
        ...baseRequestConfig,
        method: 'GET',
        url: Url,
        headers: {
          ...baseRequestConfig.headers,
          ...signedHeaders(),
          'x-s': xiaohongshuSign.generateXSGet(apiPath, a1, 'xhs-pc-web', signParams)
        }
      })
    }

    default:
      throw new Error(`Unknown Xiaohongshu API method: "${(data as { methodType?: string }).methodType}"`)
  }
}

/**
 * 全局数据获取函数
 */
const GlobalGetData = async <T extends { code: number, msg?: string } | string>(
  methodType: string,
  config: AxiosRequestConfig
) => {
  const requestUrl = config.url ?? ''
  try {
    const response = await fetchResponse<T>(config)
    if (isNetworkErrorResult(response)) return unwrapNetworkError(response, methodType)
    const { status, data, headers } = response
    if (status === xiaohongshuAPIErrorCode.RISK_CONTROL || status === xiaohongshuAPIErrorCode.RISK_CONTROL_CHALLENGE) {
      const header = headers && typeof headers.get === 'function'
        ? headers.get('verifytype')
        : Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === 'verifytype')?.[1]
      const value = Array.isArray(header) ? header[0] : header
      const verifyType = typeof value === 'string' ? value.trim() : ''
      const diagnostic = /^[A-Za-z0-9_-]{1,32}$/.test(verifyType) ? `，verifyType=${verifyType}` : ''
      return createRequestError(status, null, {
        errorDescription: `小红书请求被风控拒绝（HTTP ${status}${diagnostic}）`,
        requestType: methodType,
        requestUrl,
        responseCode: String(status),
        reason: 'risk_control'
      })
    }

    if (status < 400 && typeof data === 'string' && methodType === 'noteDetail:html' && /<html\b[^>]*>/i.test(data)) return data
    if (status < 400 && typeof data !== 'string' && data?.code === 0) return data

    const body = typeof data === 'string' ? undefined : data as { code?: number, data?: { msg?: string }, msg?: string } | undefined
    const errorDescription = status >= 400
      ? `小红书请求失败（HTTP ${status}）：${body?.data?.msg ?? body?.msg ?? 'Unknown error'}`
      : `API request failed: ${body?.data?.msg ?? body?.msg ?? 'Unknown error'}, code: ${body?.code}`
    emitLogError('Xiaohongshu API request failed [' + methodType + ']:', errorDescription)
    return createRequestError(status >= 400 ? status : xiaohongshuAPIErrorCode.ILLEGAL_REQUEST, null, {
      errorDescription, requestType: methodType, requestUrl
    })
  } catch (error) {
    return normalizeUnknownError(error, methodType, requestUrl)
  }
}
