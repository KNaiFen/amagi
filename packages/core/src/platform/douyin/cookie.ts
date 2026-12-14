export type UifidSource = 'UIFID' | 'UIFID_TEMP' | 'missing'

export interface NormalizedDouyinCookie {
  cookie: string
  uifidSource: UifidSource
}

const unquote = (value: string): string => {
  let result = value
  while (result.length >= 2 && (result[0] === '"' || result[0] === "'") && result.at(-1) === result[0]) {
    result = result.slice(1, -1)
  }
  return result
}

const parseCookieRecord = (raw: string): Record<string, string> => {
  const jar: Record<string, string> = {}
  for (const part of raw.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) continue
    const name = trimmed.slice(0, eqIndex).trim()
    if (!name) continue
    jar[name] = trimmed.slice(eqIndex + 1).trim()
  }
  return jar
}

const serializeCookieRecord = (jar: Record<string, string>): string =>
  Object.entries(jar)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ')

/**
 * 规范化抖音 Cookie 文本：
 * - 清洗换行符与值外层成对引号；
 * - 若缺少 `UIFID` 但存在 `UIFID_TEMP`，自动补写 `UIFID=<UIFID_TEMP>`。
 */
export const normalizeDouyinCookie = (raw?: string | null): NormalizedDouyinCookie => {
  const text = raw?.trim() ?? ''
  if (!text) return { cookie: '', uifidSource: 'missing' }

  const jar = parseCookieRecord(text.replace(/[\r\n]+/g, '; '))
  let changed = /[\r\n]|\s=|=\s/.test(text)
  for (const name of Object.keys(jar)) {
    const value = unquote(jar[name])
    if (value !== jar[name]) {
      changed = true
      jar[name] = value
    }
  }

  let uifidSource: UifidSource = jar.UIFID ? 'UIFID' : 'missing'
  if (!jar.UIFID && jar.UIFID_TEMP) {
    jar.UIFID = jar.UIFID_TEMP
    changed = true
    uifidSource = 'UIFID_TEMP'
  }

  return {
    cookie: changed ? serializeCookieRecord(jar) : text,
    uifidSource
  }
}

/**
 * 抖音访客标识 UIFID 在 Cookie 中的全部已知拼写（按查找优先级排序）
 */
export const UIFID_COOKIE_NAMES: readonly string[] = [
  'uifid',
  'uifid_temp',
  'uifidtemp',
  'UIFID',
  'UIFID_TEMP',
  'UIFIDTEMP'
]

/**
 * 按精确 Cookie 名提取真实 UIFID；缺失时返回空串，绝不在本地伪造。
 */
export const extractUifidFromCookie = (cookie?: string | null): string => {
  const normalized = normalizeDouyinCookie(cookie).cookie
  if (!normalized) return ''
  const jar = parseCookieRecord(normalized)
  for (const name of UIFID_COOKIE_NAMES) {
    const value = jar[name]?.trim()
    if (value) return value
  }
  return ''
}
