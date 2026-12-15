/**
 * 抖音 Fetcher 模块入口
 * @module fetchers/douyin
 */

// 导入所有函数用于组装 fetcher 对象
import { fetchDouyinShareCarrierParse as fetchShareCarrierParse, fetchDouyinShareSettings as fetchShareSettings } from '../../../platform/douyin/shareCarrier'
import { fetchCommentReplies, fetchWorkComments } from './comment'
import { fetchEmojiList, fetchLiveRoomInfo, fetchMusicInfo } from './misc'
import { searchContent } from './search'
import type { IDouyinFetcher } from './types'
import { fetchUserFavoriteList, fetchUserProfile, fetchUserRecommendList, fetchUserVideoList } from './user'
import { fetchDanmakuList, fetchMixAweme, parseWork } from './video'

// 导出所有 API 函数
export * from './comment'
export * from './misc'
export * from './search'
export * from './user'
export * from './video'

// 导出绑定函数和类型
export type { IBoundDouyinFetcher } from './bound'
export { createBoundDouyinFetcher } from './bound'

// 导出接口类型
export type { DouyinMixAwemeOptions, IDouyinFetcher } from './types'

/**
 * 抖音数据获取器
 * 包含所有抖音 API 方法，调用时需要传递 cookie
 * @example
 * ```typescript
 * import { douyinFetcher } from '@ikenxuan/amagi'
 *
 * const result = await douyinFetcher.parseWork({ aweme_id: '7123456789' }, cookie)
 * ```
 */
export const douyinFetcher = {
  parseWork,
  fetchMixAweme,
  fetchShareSettings,
  fetchShareCarrierParse,
  fetchDanmakuList,

  // 评论
  fetchWorkComments,
  fetchCommentReplies,

  // 用户
  fetchUserProfile,
  fetchUserVideoList,
  fetchUserFavoriteList,
  fetchUserRecommendList,

  // 搜索
  searchContent,

  // 其他
  fetchMusicInfo,
  fetchLiveRoomInfo,
  fetchEmojiList,
} as IDouyinFetcher

/** 抖音 Fetcher 类型 */
export type DouyinFetcher = typeof douyinFetcher

/** 绑定 Cookie 的抖音 Fetcher 类型 */
export type BoundDouyinFetcher = import('./bound').IBoundDouyinFetcher
