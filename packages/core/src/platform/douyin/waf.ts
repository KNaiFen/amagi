import { createHash } from 'node:crypto'

/** 抖音 WAF 工作量证明挑战答案写入的 Cookie 名 */
export const WAF_CHALLENGE_COOKIE = '_wafchallengeid'

/** 暴搜上界，与挑战页脚本的 i > 1e6 一致 */
const MAX_PROBE = 1_000_000

interface WafChallengeBody {
  v?: { a?: unknown, b?: unknown, c?: unknown }
  s?: unknown
  d?: unknown
}

/**
 * 判断响应体是否为抖音 WAF 工作量证明挑战页（排除人工滑块验证码页）。
 */
export const isDouyinWafChallengeHtml = (data: unknown): data is string => {
  if (typeof data !== 'string' || !data) return false
  if (data.includes('TTGCaptcha') || data.includes('验证码中间页')) return false
  return data.includes(WAF_CHALLENGE_COOKIE) || data.includes('WAFJS')
}

/**
 * 解算抖音 WAF 工作量证明挑战页，算出 `_wafchallengeid` 的 Cookie 值。
 * @param html WAF 挑战页 HTML 正文
 * @returns `_wafchallengeid` 值；非 WAF 页、载荷异常或上界内无解时返回 `undefined`
 */
export const solveWafChallenge = (html: string): string | undefined => {
  if (!isDouyinWafChallengeHtml(html)) return undefined

  const match = /cs="([^"]+)"/.exec(html)
  if (!match) return undefined

  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'))
  } catch {
    return undefined
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined

  const body = parsed as WafChallengeBody
  const prefixB64 = body.v?.a
  const expectB64 = body.v?.c
  if (typeof prefixB64 !== 'string' || typeof expectB64 !== 'string' || !prefixB64 || !expectB64) {
    return undefined
  }

  const prefix = Buffer.from(prefixB64, 'base64')
  const expect = Buffer.from(expectB64, 'base64').toString('hex')
  if (prefix.length === 0 || expect.length === 0) return undefined

  for (let i = 0; i <= MAX_PROBE; i++) {
    const digest = createHash('sha256').update(prefix).update(String(i), 'utf8').digest('hex')
    if (digest !== expect) continue
    body.d = Buffer.from(String(i), 'utf8').toString('base64')
    return Buffer.from(JSON.stringify(body), 'utf8').toString('base64')
  }

  return undefined
}

/**
 * 将解算出的 `_wafchallengeid` 合并进请求 Cookie（同名后写覆盖）。
 */
export const mergeWafChallengeCookie = (cookie: string | undefined, challengeValue: string): string => {
  const parts: string[] = []
  let replaced = false

  for (const segment of (cookie ?? '').split(';')) {
    const trimmed = segment.trim()
    if (!trimmed) continue
    const eqIndex = trimmed.indexOf('=')
    const name = eqIndex > 0 ? trimmed.slice(0, eqIndex).trim() : trimmed
    if (name === WAF_CHALLENGE_COOKIE) {
      if (!replaced) {
        parts.push(`${WAF_CHALLENGE_COOKIE}=${challengeValue}`)
        replaced = true
      }
      continue
    }
    parts.push(trimmed)
  }

  if (!replaced) {
    parts.push(`${WAF_CHALLENGE_COOKIE}=${challengeValue}`)
  }

  return parts.join('; ')
}
