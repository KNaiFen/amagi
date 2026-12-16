import zod from 'zod'

import type { OneNote_V0 } from '../types/ReturnDataType/Xiaohongshu/OneNote/OneNote_V0'

/**
 * 智能数字转换器 - 自动处理字符串到数字的转换并提供自定义错误信息
 * @param errorMessage - 自定义错误信息
 * @param minValue - 最小值限制（可选，默认为1）
 * @param isInteger - 是否要求整数（可选，默认为false）
 * @returns Zod数字验证器
 */
export function smartNumber (errorMessage: string, minValue?: number, isInteger?: boolean): zod.ZodCoercedNumber<unknown>
export function smartNumber (errorMessage: string, minValue: number = 1, isInteger: boolean = false): zod.ZodCoercedNumber<unknown> {
  if (isInteger) {
    return zod.coerce.number({ error: errorMessage })
      .int({ error: `${errorMessage.replace('不能为空', '')}必须是整数，不能包含小数` })
      .min(minValue, { error: `${errorMessage.replace('不能为空', '')}必须大于等于${minValue}` })
  } else {
    return zod.coerce.number({ error: errorMessage })
      .min(minValue, { error: `${errorMessage.replace('不能为空', '')}必须大于等于${minValue}` })
  }
}

/**
 * 智能整数转换器 - 专门用于整数类型的转换
 * @param errorMessage - 自定义错误信息
 * @param minValue - 最小值限制（可选，默认为0）
 * @returns Zod整数验证器
 */
export const smartInteger = (errorMessage: string, minValue: number = 0): zod.ZodCoercedNumber<unknown> => {
  return smartNumber(errorMessage, minValue, true)
}

/**
 * 智能正整数转换器 - 专门用于正整数类型的转换
 * @param errorMessage - 自定义错误信息
 * @returns Zod正整数验证器
 */
export const smartPositiveInteger = (errorMessage: string): zod.ZodCoercedNumber<unknown> => {
  return smartNumber(errorMessage, 1, true)
}

const extractInitialStateFromHtml = (html: string) => {
  const match = html.match(/<script>\s*window\.__INITIAL_STATE__=(.+?)<\/script>/s)
  if (!match?.[1]) {
    return null
  }

  const source = match[1]
  // 字符串作为完整词元保留；Set 只在其参数数组结束时去掉右括号。
  const tokens = /"(?:[^"\\]|\\[\s\S])*"|(?<![\w$])(?:undefined(?![\w$])|new\s+Set\s*\(\s*(\[|\)))|\[|\]/g
  const setEnd = /\s*\)/y
  const setDepths: number[] = []
  let arrayDepth = 0
  let offset = 0
  let json = ''

  for (const token of source.matchAll(tokens)) {
    const [value, setArgument] = token
    json += source.slice(offset, token.index)
    offset = token.index + value.length

    if (setArgument === '[' || value === '[') {
      arrayDepth++
      if (setArgument === '[') setDepths.push(arrayDepth)
    } else if (value === ']') {
      if (setDepths.at(-1) === arrayDepth) {
        setEnd.lastIndex = offset
        if (!setEnd.test(source)) return null
        offset = setEnd.lastIndex
        setDepths.pop()
      }
      arrayDepth--
    }

    json += setArgument === ')' ? '[]' : setArgument ?? (value === 'undefined' ? 'null' : value)
  }

  try {
    return JSON.parse(json + source.slice(offset))
  } catch {
    return null
  }
}

const camelToSnakeCase = (value: string): string => {
  if (value.includes('_')) return value
  return value.replace(/([A-Z])/g, '_$1').toLowerCase()
}

const normalizeXiaohongshuStateValue = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(item => normalizeXiaohongshuStateValue(item))
  }

  if (!value || typeof value !== 'object') {
    return value
  }

  const entries = Object.entries(value as Record<string, unknown>).map(([key, item]) => [
    camelToSnakeCase(key),
    normalizeXiaohongshuStateValue(item)
  ])

  return Object.fromEntries(entries)
}

type XiaohongshuNoteCard = NonNullable<OneNote_V0['data']['items'][number]['note_card']>

const resolveXiaohongshuHtmlNote = (
  state: any,
  noteId?: string,
  fallbackXsecToken?: string
): { noteCard: XiaohongshuNoteCard, resolvedNoteId: string } | null => {
  const noteDetailMap = state?.note?.noteDetailMap
  if (!noteDetailMap || typeof noteDetailMap !== 'object') {
    return null
  }

  const resolvedNoteId = (() => {
    if (noteId) return Object.hasOwn(noteDetailMap, noteId) ? noteId : undefined
    const currentNoteId = state?.note?.currentNoteId
    if (currentNoteId && noteDetailMap[currentNoteId]) return currentNoteId
    return Object.keys(noteDetailMap)[0]
  })()

  if (!resolvedNoteId) {
    return null
  }

  const rawNote = noteDetailMap[resolvedNoteId]?.note
  if (!rawNote || typeof rawNote !== 'object') {
    return null
  }
  if (noteId && [rawNote.noteId, rawNote.note_id].some(id => id != null && id !== '' && id !== noteId)) {
    return null
  }

  const noteCard = normalizeXiaohongshuStateValue(rawNote) as XiaohongshuNoteCard
  noteCard.note_id ||= resolvedNoteId
  noteCard.xsec_token ||= fallbackXsecToken

  return {
    noteCard,
    resolvedNoteId
  }
}

/**
 * 从小红书笔记详情页 HTML 中提取兼容 API 的笔记详情结构
 * @param html - 笔记详情页 HTML
 * @param noteId - 目标笔记 ID（可选）
 * @param fallbackXsecToken - 当页面状态未提供 xsec_token 时使用的回退 token
 * @returns 兼容 OneNote_V0 的详情结构或 null
 */
export const extractXiaohongshuNoteDetailFromHtml = (
  html: string,
  noteId?: string,
  fallbackXsecToken?: string
): OneNote_V0 | null => {
  const state = extractInitialStateFromHtml(html)
  if (!state) {
    return null
  }

  const resolved = resolveXiaohongshuHtmlNote(state, noteId, fallbackXsecToken)
  if (!resolved) {
    return null
  }

  return {
    code: 0,
    success: true,
    msg: 'success',
    data: {
      current_time: Number(state?.global?.serverTime ?? Date.now()),
      cursor_score: '',
      items: [
        {
          id: resolved.resolvedNoteId,
          note_card: resolved.noteCard
        }
      ]
    }
  }
}
