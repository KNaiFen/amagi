import { Axios, AxiosHeaders, getAdapter } from 'axios'

import { createRequestError } from '../../model/request-error'
import type { RequestConfig } from '../../server'
import type { ErrorDetail } from '../../types/NetworksConfigType'
import { createErrorResponse, createSuccessResponse, type ErrorResult, type Result } from '../../validation'

export type DouyinShareRequestConfig = Pick<RequestConfig, 'timeout' | 'proxy' | 'httpAgent' | 'httpsAgent' | 'adapter'>
export interface DouyinShareCarrierOptions {
  code_info: string
  carrier_type?: number
  source_from?: string
}
export interface DouyinShareCarrierData {
  schema: string
  share_scene?: string
}
export interface DouyinShareSettings {
  command_patterns: string[]
}
export interface DouyinShareTarget {
  canonicalUrl: string
  kind: 'work' | 'mix'
  id: string
}

const DEFAULT_SHARE_UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/125.0.0.0 Mobile Safari/537.36'
const SHARE_HOST = 'https://aweme.snssdk.com'
// The Axios constructor does not merge with the application's axios.defaults.
const shareClient = new Axios({})

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

async function requestShare<T> (
  path: string,
  type: string,
  params: Record<string, string>,
  validate: (body: Record<string, unknown>, fail: ShareFailure) => Result<T>,
  { timeout = 4000, proxy = false, httpAgent, httpsAgent, adapter = getAdapter('http') }: DouyinShareRequestConfig = {}
): Promise<Result<T>> {
  const endpoint = SHARE_HOST + path
  const fail: ShareFailure = (code, message, reason) => createErrorResponse(
    createRequestError(code, null, { errorDescription: message, requestType: type, requestUrl: endpoint, reason }),
    message,
    code
  )
  try {
    const response = await shareClient.get<unknown>(endpoint + '?' + new URLSearchParams({ aid: '1128', ...params }), {
      timeout, proxy, httpAgent, httpsAgent, adapter,
      signal: timeout > 0 ? AbortSignal.timeout(timeout) : undefined,
      headers: new AxiosHeaders({ 'User-Agent': DEFAULT_SHARE_UA, Accept: 'application/json' }),
      responseType: 'text',
      transformResponse: [(data) => data],
      maxRedirects: 0
    })
    if (response.status < 200 || response.status >= 300) return fail(response.status, '抖音匿名分享接口 HTTP 请求失败')

    const body: unknown = typeof response.data === 'string' ? JSON.parse(response.data) : response.data
    if (!isRecord(body) || body.status_code !== 0) return fail(502, '抖音匿名分享接口返回异常')
    return validate(body, fail)
  } catch {
    // Axios errors include the full request URL, which contains the share command.
    return fail(502, '抖音匿名分享接口请求失败')
  }
}

type ShareFailure = (code: number, message: string, reason?: ErrorDetail['reason']) => ErrorResult

export function fetchDouyinShareSettings (requestConfig?: DouyinShareRequestConfig): Promise<Result<DouyinShareSettings>> {
  return requestShare('/aweme/v2/platform/share/settings/', 'shareSettings', {}, (body, fail) => {
    const settings = 'command_patterns' in body || !isRecord(body.data) ? body : body.data
    const patterns = settings.command_patterns ?? []
    if (!Array.isArray(patterns) || !patterns.every(item => typeof item === 'string')) {
      return fail(502, '抖音口令规则格式无效')
    }
    return createSuccessResponse({ command_patterns: patterns }, '获取成功', 200)
  }, requestConfig)
}

export function fetchDouyinShareCarrierParse (
  { code_info, carrier_type = 3, source_from = '' }: DouyinShareCarrierOptions,
  requestConfig?: DouyinShareRequestConfig
): Promise<Result<DouyinShareCarrierData>> {
  const path = '/aweme/share/carrier/parse/'
  const code = code_info.trim()
  if (!code) {
    const message = '抖音分享口令不能为空'
    return Promise.resolve(createErrorResponse(createRequestError(400, null, {
      errorDescription: message, requestType: 'shareCarrierParse', requestUrl: SHARE_HOST + path
    }), message, 400))
  }
  return requestShare(path, 'shareCarrierParse', { code_info: code, carrier_type: String(carrier_type), source_from }, (body, fail) => {
    if (!isRecord(body.data)) return fail(502, '抖音口令解析响应格式无效')
    const { schema, share_scene, ...data } = body.data
    if (schema == null || (typeof schema === 'string' && !schema.trim())) {
      return fail(404, '抖音口令未匹配或已失效', 'not_found')
    }
    if (typeof schema !== 'string') return fail(502, '抖音口令解析响应格式无效')
    return createSuccessResponse({ ...data, schema, ...(typeof share_scene === 'string' ? { share_scene } : {}) }, '获取成功', 200)
  }, requestConfig)
}

const officialHosts = new Set(['douyin.com', 'www.douyin.com', 'iesdouyin.com', 'www.iesdouyin.com'])

export function extractDouyinShareTarget (input: string, shareScene?: string): DouyinShareTarget | null {
  const source = input.trim()
  const url = URL.parse(source)
  const authority = /^[a-z][a-z\d+.-]*:\/\/([^/?#]*)/i.exec(source)?.[1]
  if (!url || url.username || url.password || url.port || /[@:\\]/.test(authority ?? '') || /[\t\r\n\\]/.test(source)) return null

  const { protocol, hostname, pathname, searchParams } = url
  const workIds = [...searchParams.getAll('item_id'), ...searchParams.getAll('aweme_id')]
  const mixIds = searchParams.getAll('mix_id')
  let workType: string | undefined
  let pathId: string | undefined
  let kind: DouyinShareTarget['kind']

  if (protocol === 'aweme:' || protocol === 'snssdk1128:') {
    const route = hostname ? '/' + hostname + pathname : '/' + pathname.replace(/^\//, '')
    const work = /^\/(?:(aweme|article|note|slides|video)\/)?detail(?:\/(\d+))?\/?$/.exec(route)
    const mix = /^\/(?:mix|playlet)\/detail(?:\/(\d+))?\/?$/.exec(route)
    if (work) {
      kind = 'work'
      if (work[1] !== 'aweme') workType = work[1]
      pathId = work[2]
    } else if (mix) {
      kind = 'mix'
      pathId = mix[1]
    } else return null
  } else if (protocol === 'https:' && authority && officialHosts.has(hostname)) {
    const work = /^(?:\/share)?\/(video|note|article|slides)\/(\d+)\/?$/.exec(pathname)
    const mix = /^(?:\/share\/(?:playlet|mix)\/detail|\/collection)\/(\d+)\/?$/.exec(pathname)
    if (work) {
      kind = 'work'
      workType = work[1]
      pathId = work[2]
    } else if (mix) {
      kind = 'mix'
      pathId = mix[1]
    } else if (/^\/(?:discover\/?)?$/.test(pathname) && searchParams.has('modal_id')) {
      kind = 'work'
      workIds.push(...searchParams.getAll('modal_id'))
    } else return null
  } else return null

  if (kind === 'mix' ? workIds.length : mixIds.length) return null
  const ids = new Set([...(kind === 'mix' ? mixIds : workIds), ...(pathId ? [pathId] : [])])
  if (ids.size !== 1) return null
  const [id] = ids
  if (!/^\d+$/.test(id)) return null

  const route = kind === 'mix' ? 'collection' : workType ?? (shareScene === 'long_article' ? 'article' : 'video')
  return { canonicalUrl: 'https://www.douyin.com/' + route + '/' + id, kind, id }
}

export function extractDouyinWorkId (input: string): string | null {
  const target = extractDouyinShareTarget(input)
  return target?.kind === 'work' ? target.id : null
}
