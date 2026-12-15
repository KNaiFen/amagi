/**
 * 抖音参数验证模块
 *
 * 提供抖音 API 参数的 Zod 验证 Schema
 *
 * @module validation/douyin
 */

import { DouyinMethodOptionsMap } from 'amagi/types/DouyinAPIParams'
import zod from 'zod'

import { smartPositiveInteger } from './utils'

/** 作品参数验证 */
export const DouyinWorkParamsSchema: zod.ZodType<DouyinMethodOptionsMap['WorkParams']> = zod.object({
  methodType: zod.enum(['parseWork'], {
    error: '方法类型必须是指定的枚举值之一'
  }),
  aweme_id: zod.string({ error: '视频ID必须是字符串' }).min(1, { error: '视频ID不能为空' })
})

/** 评论参数验证 */
export const DouyinCommentParamsSchema: zod.ZodType<DouyinMethodOptionsMap['CommentParams']> = zod.object({
  methodType: zod.literal('comments', { error: '方法类型必须是"comments"' }),
  aweme_id: zod.string({ error: '视频ID必须是字符串' }).min(1, { error: '视频ID不能为空' }),
  number: smartPositiveInteger('评论数量必须是正整数').optional().default(50),
  cursor: zod.coerce.number({ error: '游标必须是数字' }).int({ error: '游标必须是整数' }).min(0, { error: '游标不能小于0' }).default(0).optional()
})

/** 搜索参数验证 */
export const DouyinSearchParamsSchema: zod.ZodType<DouyinMethodOptionsMap['SearchParams']> = zod.object({
  methodType: zod.literal('search', {
    error: '方法类型必须是"search"'
  }),
  query: zod.string({ error: '搜索词必须是字符串' }).min(1, { error: '搜索词不能为空' }),
  type: zod.enum(['general', 'user', 'video'], {
    error: '搜索类型必须是"general"、"user"或"video"'
  }).optional().default('general'),
  number: smartPositiveInteger('搜索数量必须是正整数').optional().default(10),
  search_id: zod.string({ error: '搜索ID必须是字符串' }).optional()
})

/** 评论回复参数验证 */
export const DouyinCommentReplyParamsSchema: zod.ZodType<DouyinMethodOptionsMap['CommentReplyParams']> = zod.object({
  methodType: zod.literal('commentReplies', { error: '方法类型必须是"commentReplies"' }),
  aweme_id: zod.string({ error: '视频ID必须是字符串' }).min(1, { error: '视频ID不能为空' }),
  comment_id: zod.string({ error: '评论ID必须是字符串' }).min(1, { error: '评论ID不能为空' }),
  number: smartPositiveInteger('评论数量必须是正整数').optional().default(5),
  cursor: zod.coerce.number({ error: '游标必须是数字' }).int({ error: '游标必须是整数' }).min(0, { error: '游标不能小于0' }).default(0).optional()
})

/** 用户参数验证 */
export const DouyinUserParamsSchema: zod.ZodType<DouyinMethodOptionsMap['UserParams']> = zod.object({
  methodType: zod.literal('userProfile', {
    error: '方法类型必须是"userProfile"'
  }),
  sec_uid: zod.string({ error: '用户ID必须是字符串' }).min(1, { error: '用户ID不能为空' })
})

/** 用户列表参数验证（视频列表、喜欢列表、推荐列表） */
export const DouyinUserListParamsSchema: zod.ZodType<DouyinMethodOptionsMap['UserListParams']> = zod.object({
  methodType: zod.enum(['userVideoList', 'userFavoriteList', 'userRecommendList'], {
    error: '方法类型必须是指定的枚举值之一'
  }),
  sec_uid: zod.string({ error: '用户ID必须是字符串' }).min(1, { error: '用户ID不能为空' }),
  number: smartPositiveInteger('获取数量必须是正整数').optional().default(18),
  max_cursor: zod.string({ error: '游标必须是字符串' }).optional(),
  request_item_cursor: zod.coerce.number({ error: '请求游标必须是数字' }).int({ error: '请求游标必须是整数' }).min(0, { error: '请求游标不能小于0' }).optional(),
  time_list: zod.array(zod.string({ error: '时间分组必须是字符串' }), { error: '时间分组必须是字符串数组' }).optional()
})

/** 音乐参数验证 */
export const DouyinMusicParamsSchema: zod.ZodType<DouyinMethodOptionsMap['MusicParams']> = zod.object({
  methodType: zod.literal('musicInfo', { error: '方法类型必须是"musicInfo"' }),
  music_id: zod.string({ error: '音乐ID必须是字符串' }).min(1, { error: '音乐ID不能为空' })
})

/** 直播间参数验证 */
export const DouyinLiveRoomParamsSchema: zod.ZodType<DouyinMethodOptionsMap['LiveRoomParams']> = zod.object({
  methodType: zod.literal('liveRoomInfo', { error: '方法类型必须是"liveRoomInfo"' }),
  web_rid: zod.string({ error: '直播间ID必须是字符串' }).min(1, { error: '直播间ID不能为空' }),
  room_id: zod.string({ error: '直播间ID必须是字符串' }).min(1, { error: '直播间ID不能为空' })
})

/** 表情列表参数验证 */
export const DouyinEmojiListParamsSchema: zod.ZodType<DouyinMethodOptionsMap['EmojiListParams']> = zod.object({
  methodType: zod.literal('emojiList', { error: '方法类型必须是"emojiList"' })
})

/** 弹幕参数验证 */
export const DANMAKU_MAX_DURATION_MS = 604_800_000

export const DouyinDanmakuParamsSchema: zod.ZodType<DouyinMethodOptionsMap['DanmakuParams']> = zod.object({
  methodType: zod.literal('danmakuList', { error: '方法类型必须是"danmakuList"' }),
  aweme_id: zod.string({ error: '视频ID必须是字符串' }).min(1, { error: '视频ID不能为空' }),
  start_time: zod.coerce.number({ error: '开始时间必须是数字' }).int({ error: '开始时间必须是整数' }).min(0, { error: '开始时间不能小于0' }).optional(),
  end_time: zod.coerce.number({ error: '结束时间必须是数字' }).int({ error: '结束时间必须是整数' }).min(0, { error: '结束时间不能小于0' }).optional(),
  duration: zod.coerce.number({ error: '视频时长必须是数字' }).int({ error: '视频时长必须是整数' }).min(0, { error: '视频时长不能小于0' })
    .max(DANMAKU_MAX_DURATION_MS, { error: '视频时长不能超过 7 天' })
}).refine(
  (data) => {
    if (data.end_time !== undefined) {
      return data.end_time <= data.duration
    }
    return true
  },
  {
    error: '获取弹幕区间的结束时间不能超过视频总时长',
    path: ['end_time']
  }
).refine(
  (data) => {
    if (data.start_time !== undefined && data.end_time !== undefined) {
      return data.start_time < data.end_time
    }
    return true
  },
  {
    error: '获取弹幕区间的开始时间必须小于结束时间',
    path: ['start_time']
  }
)

export const DouyinMixAwemeParamsSchema: zod.ZodType<DouyinMethodOptionsMap['MixAwemeParams']> = zod.object({
  methodType: zod.literal('mixAweme'),
  mix_id: zod.string().trim().min(1),
  number: zod.number().int().positive().optional(),
  cursor: zod.number().int().nonnegative().optional()
})

/** 抖音参数验证模式映射 */
export const DouyinValidationSchemas = {
  parseWork: DouyinWorkParamsSchema,
  mixAweme: DouyinMixAwemeParamsSchema,
  comments: DouyinCommentParamsSchema,
  userProfile: DouyinUserParamsSchema,
  userVideoList: DouyinUserListParamsSchema,
  userFavoriteList: DouyinUserListParamsSchema,
  userRecommendList: DouyinUserListParamsSchema,
  search: DouyinSearchParamsSchema,
  musicInfo: DouyinMusicParamsSchema,
  liveRoomInfo: DouyinLiveRoomParamsSchema,
  emojiList: DouyinEmojiListParamsSchema,
  commentReplies: DouyinCommentReplyParamsSchema,
  danmakuList: DouyinDanmakuParamsSchema
} as const

/** 抖音方法类型 */
export type DouyinMethodType = keyof typeof DouyinValidationSchemas
