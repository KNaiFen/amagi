import axios from 'axios'

import type { RequestConfig } from 'amagi/server'

import { getBilibiliDefaultConfig } from '../defaultConfigs'
import getCorrespondPath from './sign/CorrespondPath'

export interface BilibiliCredential {
  cookie: string
  refreshToken: string
}

export interface BilibiliCredentialRefreshOptions {
  refreshToken: string
  onCredentialIssued?: (credential: BilibiliCredential) => void | Promise<void>
}

const failureMessages = {
  validate: '缺少 B 站 CSRF Cookie 或续期令牌',
  info: 'B 站未通过登录状态检查',
  correspond: '无法取得 B 站续期 CSRF',
  refresh: 'B 站未返回完整的新登录凭证',
  persist: '新凭证保存失败，未提交旧令牌作废请求',
  confirm: 'B 站未确认旧令牌作废'
}

type RefreshStage = keyof typeof failureMessages

export type BilibiliCredentialRefreshResult =
  | { ok: true; status: 'confirmed'; credential: BilibiliCredential }
  | { ok: false; status: 'confirm_failed'; credential: BilibiliCredential; stage: 'confirm'; message: string; code?: number }
  | { ok: false; status: 'failed'; stage: Exclude<RefreshStage, 'confirm'>; message: string; code?: number }

interface PassportResponse<T = unknown> {
  code: number
  data?: T
}

const passport = 'https://passport.bilibili.com/x/passport-login/web'
const http = axios.create()
const cookieAttributes = /^(?:path|domain|expires|max-age|same-site|samesite)$/i

const readCookiePairs = (cookie: string): Map<string, string> => {
  const entries = new Map<string, string>()
  for (const field of cookie.split(';')) {
    const pair = field.trim()
    const separator = pair.indexOf('=')
    if (separator < 1) continue
    const name = pair.slice(0, separator)
    if (!cookieAttributes.test(name)) entries.set(name, pair.slice(separator + 1))
  }
  return entries
}

export const refreshCredential = async (
  { refreshToken, onCredentialIssued }: BilibiliCredentialRefreshOptions,
  cookie = '',
  requestConfig?: RequestConfig
): Promise<BilibiliCredentialRefreshResult> => {
  const cookies = readCookiePairs(cookie)
  const csrf = cookies.get('bili_jct')
  if (!csrf || !refreshToken) {
    return { ok: false, status: 'failed', stage: 'validate', message: failureMessages.validate }
  }

  const request = async <T>(url: string, cookie: string, data?: URLSearchParams, params?: Record<string, string>) => {
    const defaults = getBilibiliDefaultConfig(cookie, requestConfig)
    const config = axios.mergeConfig(defaults, {
      headers: {
        Cookie: cookie,
        ...(data && { 'Content-Type': 'application/x-www-form-urlencoded' })
      }
    })
    // 直接使用 Axios，避免通用请求层重试会更换凭证的 POST。
    const response = await http.request<T>({
      ...config,
      url,
      method: data ? 'POST' : 'GET',
      params,
      data,
      maxRedirects: 0,
      validateStatus: status => status >= 200 && status < 300
    })
    if (response.status < 200 || response.status >= 300) throw response.status
    return response
  }

  let stage: Exclude<RefreshStage, 'validate' | 'confirm'> = 'info'
  let credential: BilibiliCredential
  let newCsrf: string

  try {
    const { data: info } = await request<PassportResponse<{ timestamp?: number }>>(
      `${passport}/cookie/info`, cookie, undefined, { csrf }
    )
    if (info.code !== 0) throw info.code

    stage = 'correspond'
    const path = await getCorrespondPath(info.data?.timestamp ?? Date.now())
    const { data: html } = await request<string>(`https://www.bilibili.com/correspond/1/${path}`, cookie)
    const refreshCsrf = /<div id="1-name">([^<]+)<\/div>/.exec(html)?.[1].trim()
    if (!refreshCsrf) throw new Error(failureMessages.correspond)

    stage = 'refresh'
    const { data: refreshed, headers } = await request<PassportResponse<{ refresh_token: string }>>(
      `${passport}/cookie/refresh`, cookie, new URLSearchParams({
        csrf,
        refresh_csrf: refreshCsrf,
        source: 'main_web',
        refresh_token: refreshToken
      })
    )
    if (refreshed.code !== 0) throw refreshed.code
    const token = refreshed.data?.refresh_token
    const setCookies = headers['set-cookie'] ?? []
    const issued = readCookiePairs(setCookies.map(value => value.split(';', 1)[0]).join('; '))
    const issuedCsrf = issued.get('bili_jct')
    if (!token || !issuedCsrf || !issued.get('SESSDATA')) throw new Error(failureMessages.refresh)
    newCsrf = issuedCsrf
    for (const [key, value] of issued) cookies.set(key, value)
    credential = {
      cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join('; '),
      refreshToken: token
    }

    stage = 'persist'
    await onCredentialIssued?.({ ...credential })
  } catch (error) {
    const code = stage === 'persist' ? undefined : errorCode(error)
    return { ok: false, status: 'failed', stage, message: failureMessages[stage], code }
  }

  try {
    const { data: confirmation } = await request<PassportResponse>(
      `${passport}/confirm/refresh`, credential.cookie, new URLSearchParams({
        csrf: newCsrf,
        refresh_token: refreshToken
      })
    )
    if (confirmation.code !== 0) throw confirmation.code
    return { ok: true, status: 'confirmed', credential }
  } catch (error) {
    return { ok: false, status: 'confirm_failed', credential, stage: 'confirm', message: failureMessages.confirm, code: errorCode(error) }
  }
}

const errorCode = (error: unknown): number | undefined =>
  typeof error === 'number' ? error : axios.isAxiosError(error) ? error.response?.status : undefined
