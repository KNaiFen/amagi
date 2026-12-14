import { XiaohongshuMethodOptionsMap } from 'amagi/types/XiaohongshuAPIParams'
import zod from 'zod'

/**
 * 小红书单个笔记数据参数验证模式
 */
const NoteParamsSchema: zod.ZodType<XiaohongshuMethodOptionsMap['NoteParams']> = zod.object({
  methodType: zod.literal('noteDetail', { error: 'methodType must be "noteDetail"' }),
  note_id: zod.string({ error: 'note_id must be a string' }),
  xsec_token: zod.string({ error: 'xsec_token must be a string' })
})

const CommentPageSchema = zod.object({
  note_id: zod.string({ error: 'note_id must be a string' }),
  cursor: zod.string({ error: 'cursor must be a string' }).optional(),
  xsec_token: zod.string({ error: 'xsec_token must be a string' }),
  number: zod.int().min(1).max(500).optional()
})

const CommentParamsSchema = CommentPageSchema.extend({
  methodType: zod.literal('noteComments')
})

const SubCommentParamsSchema = CommentPageSchema.extend({
  methodType: zod.literal('subComments'),
  root_comment_id: zod.string().min(1)
})

/**
 * 小红书表情列表参数验证模式
 */
const EmojiListParamsSchema: zod.ZodType<XiaohongshuMethodOptionsMap['EmojiListParams']> = zod.object({
  methodType: zod.literal('emojiList', { error: 'methodType must be "emojiList"' })
})

/**
 * 小红书验证模式映射
 */
export const XiaohongshuValidationSchemas = {
  noteDetail: NoteParamsSchema,
  noteComments: CommentParamsSchema,
  subComments: SubCommentParamsSchema,
  emojiList: EmojiListParamsSchema,
} as const

export type XiaohongshuMethodType = keyof typeof XiaohongshuValidationSchemas
