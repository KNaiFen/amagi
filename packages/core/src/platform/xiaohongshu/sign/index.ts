import { createXiaohongshuCryptoConfig } from './config'
import { Xhshow, xRapParam } from './xhshow'

const extractCookieByName = (cookieString: string, name: string): string => {
  if (!cookieString) return ''
  for (const part of cookieString.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) continue
    if (trimmed.slice(0, eqIndex).trim() === name) {
      return trimmed.slice(eqIndex + 1).trim()
    }
  }
  return ''
}

/**
 * 小红书签名算法类（基于内联新版 xhshow）
 */
export class xiaohongshuSign {
  private static client = new Xhshow(createXiaohongshuCryptoConfig())

  /**
   * 生成 GET 请求的 X-S 签名
   */
  static generateXSGet (
    path: string,
    a1Cookie: string,
    clientType: string = 'xhs-pc-web',
    params: Record<string, unknown> = {}
  ): string {
    return this.client.signXsGet(path, a1Cookie, clientType, params)
  }

  /**
   * 生成 POST 请求的 X-S 签名
   */
  static generateXSPost (
    path: string,
    a1Cookie: string,
    clientType: string = 'xhs-pc-web',
    body: Record<string, unknown> = {}
  ): string {
    return this.client.signXsPost(path, a1Cookie, clientType, body)
  }

  /**
   * 生成 X-S-Common 参数
   */
  static generateXSCommon (cookies: string, b1?: string): string {
    return this.client.signXsCommon(cookies, b1 ? { b1 } : undefined)
  }

  /**
   * 生成 X-T 毫秒时间戳
   */
  static generateXT (): number {
    return this.client.getXT()
  }

  /**
   * 生成 X-B3-Traceid（16 位随机十六进制串）
   */
  static generateXB3Traceid (): string {
    return this.client.getB3TraceId()
  }

  /**
   * 生成 X-Xray-Traceid（32 位追踪串）
   */
  static generateXrayTraceid (): string {
    return this.client.getXrayTraceId()
  }

  /**
   * 生成 X-Rap-Param 请求头（`//host/path` + 请求体）
   */
  static generateXRapParam (api: string, body: Record<string, unknown> = {}): string {
    return xRapParam(api, body)
  }

  /**
   * 从 Cookie 字符串中按名精确提取 a1 值
   */
  static extractA1FromCookie (cookieString: string): string {
    return extractCookieByName(cookieString, 'a1')
  }

  /**
   * 生成搜索 ID
   */
  static getSearchId = (): string => this.client.getSearchId()
}

export { createXiaohongshuCryptoConfig } from './config'
export { CryptoConfig, Xhshow, xRapParam } from './xhshow'
