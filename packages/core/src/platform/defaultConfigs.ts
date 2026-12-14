import { RequestConfig } from 'amagi/server'
import { AxiosRequestConfig } from 'axios'

import { normalizeDouyinCookie } from './douyin/cookie'

/**
 * 根据User-Agent生成对应的Sec-Ch-Ua值
 * @param userAgent - 用户代理字符串
 * @returns 对应的Sec-Ch-Ua值
 */
const generateSecChUa = (userAgent: string): string => {
  // 提取Chrome版本号
  const chromeMatch = userAgent.match(/Chrome\/(\d+)/)
  const chromeVersion = chromeMatch ? chromeMatch[1] : '125'

  return `"Not_A Brand";v="99", "Chromium";v="${chromeVersion}", "Google Chrome";v="${chromeVersion}"`
}

const normalizeCookie = (cookie?: string): string => {
  return (cookie ?? '')
    .split(';')
    .map(item => item.trim())
    .filter(item => item && !item.startsWith('__kkk_guest_'))
    .join('; ')
}

/**
 * 抖音平台默认请求配置
 * @param cookie - 用户Cookie
 * @param requestConfig - 外部请求配置（优先级最高）
 * @returns 合并后的请求配置
 */
export const getDouyinDefaultConfig = (cookie?: string, requestConfig?: RequestConfig) => {
  const requestHeaders = Object.entries(requestConfig?.headers ?? {})
  const headerUserAgent = requestHeaders.findLast(([name]) => name.toLowerCase() === 'user-agent')?.[1]
  const headerCookie = requestHeaders.findLast(([name]) => name.toLowerCase() === 'cookie')?.[1]
  // 优先使用外部传入的User-Agent，否则使用默认值
  const finalUserAgent = (typeof headerUserAgent === 'string' ? headerUserAgent :
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36')
    .replace(/\s+Edg\/[\d.]+/g, '')
  const effectiveCookie = typeof headerCookie === 'string' ? headerCookie : cookie
  const normalizedCookie = normalizeDouyinCookie(effectiveCookie).cookie

  const defHeaders: RequestConfig['headers'] = {
    Accept: 'application/json, text/plain, */*',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6',
    Priority: 'u=1, i',
    Referer: 'https://www.douyin.com/',
    'Sec-Ch-Ua': generateSecChUa(finalUserAgent),
    'Sec-Ch-Ua-Mobile': '?0',
    'Sec-Ch-Ua-Platform': '"Windows"',
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'same-origin'
  }

  return {
    method: 'GET',
    timeout: 10000,
    ...requestConfig,
    headers: {
      ...defHeaders,
      ...Object.fromEntries(requestHeaders.filter(([name]) => !/^(user-agent|cookie)$/i.test(name))),
      'User-Agent': finalUserAgent,
      Cookie: normalizeCookie(normalizedCookie)
    },
    normalizedCookie
  }
}

/**
 * B站平台默认请求配置
 * @param cookie - 用户Cookie
 * @param requestConfig - 外部请求配置（优先级最高）
 * @returns 合并后的请求配置
 */
export const getBilibiliDefaultConfig = (cookie?: string, requestConfig?: RequestConfig): AxiosRequestConfig => {
  // 优先使用外部传入的User-Agent，否则使用默认值
  let finalUserAgent = requestConfig?.headers?.['User-Agent'] ??
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
  // 清理 Edge 标识，避免被识别
  finalUserAgent = finalUserAgent.replace(/\s+Edg\/[\d.]+/g, '')

  const defHeaders: RequestConfig['headers'] = {
    Accept: 'application/json, text/plain, */*',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
    Referer: 'https://www.bilibili.com/',
    Priority: 'u=1, i',
    'Sec-Ch-Ua': generateSecChUa(finalUserAgent),
    'Sec-Ch-Ua-Mobile': '?0',
    'Sec-Ch-Ua-Platform': '"Windows"',
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'same-site',
    'User-Agent': finalUserAgent,
    Cookie: cookie?.trim() ?? ''
  }

  return {
    method: 'GET',
    timeout: 10000,
    ...requestConfig,
    headers: {
      ...defHeaders,
      ...(requestConfig?.headers ?? {})
    }
  }
}

/**
 * 快手平台默认请求配置
 * @param cookie - 用户Cookie
 * @param requestConfig - 外部请求配置（优先级最高）
 * @returns 合并后的请求配置
 */
export const getKuaishouDefaultConfig = (cookie?: string, requestConfig?: RequestConfig): AxiosRequestConfig => {
  const defHeaders: RequestConfig['headers'] = {
    Referer: 'https://www.kuaishou.com/new-reco',
    Origin: 'https://www.kuaishou.com',
    Accept: 'application/json, text/plain, */*',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    'Content-Type': 'application/json',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6',
    Priority: 'u=0, i',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
    Cookie: cookie?.trim() ?? ''
  }

  return {
    method: 'POST',
    timeout: 10000,
    ...requestConfig,
    headers: {
      ...defHeaders,
      ...(requestConfig?.headers ?? {})
    }
  }
}

/**
 * 获取小红书默认配置
 * @param cookie - 用户Cookie
 * @param requestConfig - 外部请求配置
 * @returns 小红书请求配置
 */
export const getXiaohongshuDefaultConfig = (cookie?: string, requestConfig?: RequestConfig) => {
  const userAgent = Object.entries(requestConfig?.headers ?? {})
    .find(([name]) => name.toLowerCase() === 'user-agent')?.[1]?.toString() ??
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0'

  return {
    headers: {
      accept: 'application/json, text/plain, */*',
      'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6',
      'cache-control': 'no-cache',
      'content-type': 'application/json;charset=UTF-8',
      pragma: 'no-cache',
      priority: 'u=1, i',
      referer: 'https://www.xiaohongshu.com/',
      'sec-ch-ua': generateSecChUa(userAgent),
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Windows"',
      'sec-fetch-dest': 'empty',
      'sec-fetch-mode': 'cors',
      'sec-fetch-site': 'same-site',
      'user-agent': userAgent,
      cookie: cookie ?? ''
    }
  }
}
