/**
 * 抖音绑定 Cookie 的 Fetcher 接口定义和工厂函数
 * @module fetchers/douyin/bound
 */

import { RequestConfig } from 'amagi/server'
import { DouyinReturnTypeMap } from 'amagi/types/ReturnDataType/Douyin'

import type { BoundMethodOverload, BoundNoParamMethodOverload } from '../shared/overload-types'
import { mergeRequestConfig } from '../../../server/request-config'
import { fetchDouyinShareCarrierParse, fetchDouyinShareSettings } from '../../../platform/douyin/shareCarrier'
import { fetchCommentReplies, fetchWorkComments } from './comment'
import { fetchEmojiList, fetchLiveRoomInfo, fetchMusicInfo } from './misc'
import { searchContent } from './search'
import type {
  DouyinCommentRepliesOptions,
  DouyinCommentsOptions,
  DouyinDanmakuOptions,
  DouyinLiveRoomOptions,
  DouyinMixAwemeOptions,
  DouyinMusicOptions,
  DouyinSearchOptions,
  DouyinUserListOptions,
  DouyinUserOptions,
  DouyinWorkOptions
} from './types'
import { fetchUserFavoriteList, fetchUserProfile, fetchUserRecommendList, fetchUserVideoList } from './user'
import { fetchDanmakuList, fetchMixAweme, parseWork } from './video'

/**
 * 绑定了 Cookie 的抖音 Fetcher 接口
 * 调用方法时无需传递 cookie 参数
 */
export interface IBoundDouyinFetcher {

  /** 聚合解析抖音作品数据 (自动识别作品类型) */
  parseWork: BoundMethodOverload<DouyinWorkOptions, DouyinReturnTypeMap['parseWork']>
  fetchMixAweme: BoundMethodOverload<DouyinMixAwemeOptions, DouyinReturnTypeMap['mixAweme']>
  fetchShareSettings: typeof fetchDouyinShareSettings
  fetchShareCarrierParse: typeof fetchDouyinShareCarrierParse

  /** 获取抖音视频弹幕数据 */
  fetchDanmakuList: BoundMethodOverload<DouyinDanmakuOptions, DouyinReturnTypeMap['danmakuList']>

  // ==================== 评论相关 ====================

  /** 获取抖音作品评论数据 */
  fetchWorkComments: BoundMethodOverload<DouyinCommentsOptions, DouyinReturnTypeMap['comments']>

  /** 获取抖音指定评论的回复数据 */
  fetchCommentReplies: BoundMethodOverload<DouyinCommentRepliesOptions, DouyinReturnTypeMap['commentReplies']>

  // ==================== 用户相关 ====================

  /** 获取抖音用户主页数据 */
  fetchUserProfile: BoundMethodOverload<DouyinUserOptions, DouyinReturnTypeMap['userProfile']>

  /** 获取抖音用户视频列表数据 */
  fetchUserVideoList: BoundMethodOverload<DouyinUserListOptions, DouyinReturnTypeMap['userVideoList']>

  /** 获取抖音用户喜欢列表数据 */
  fetchUserFavoriteList: BoundMethodOverload<DouyinUserListOptions, DouyinReturnTypeMap['userFavoriteList']>

  /** 获取抖音用户推荐列表数据 */
  fetchUserRecommendList: BoundMethodOverload<DouyinUserListOptions, DouyinReturnTypeMap['userRecommendList']>

  // ==================== 搜索相关 ====================

  /** 抖音搜索内容 */
  searchContent: BoundMethodOverload<DouyinSearchOptions, DouyinReturnTypeMap['search']>

  // ==================== 其他 ====================

  /** 获取抖音音乐数据 */
  fetchMusicInfo: BoundMethodOverload<DouyinMusicOptions, DouyinReturnTypeMap['musicInfo']>

  /** 获取抖音直播间信息 */
  fetchLiveRoomInfo: BoundMethodOverload<DouyinLiveRoomOptions, DouyinReturnTypeMap['liveRoomInfo']>

  /** 获取抖音表情列表 */
  fetchEmojiList: BoundNoParamMethodOverload<DouyinReturnTypeMap['emojiList']>
}

/**
 * 创建绑定了 Cookie 和请求配置的抖音 Fetcher
 * @param cookie - 抖音 Cookie
 * @param requestConfig - 请求配置 (可选)
 * @returns 绑定了 Cookie 的 Fetcher 对象，调用时无需传递 cookie
 * @example
 * ```typescript
 * const fetcher = createBoundDouyinFetcher('your_cookie')
 * const result = await fetcher.parseWork({ aweme_id: '7123456789' })
 * // 严格模式
 * const strictResult = await fetcher.parseWork({ aweme_id: '7123456789', typeMode: 'strict' })
 * ```
 */
export function createBoundDouyinFetcher (
  cookie: string,
  requestConfig?: RequestConfig
): IBoundDouyinFetcher {
  const resolveRequestConfig = (reqConfig?: RequestConfig) => mergeRequestConfig(requestConfig, reqConfig)

  return {
    parseWork: (options, reqConfig?: RequestConfig) => parseWork(options, cookie, resolveRequestConfig(reqConfig)),
    fetchMixAweme: (options, reqConfig?: RequestConfig) => fetchMixAweme(options, cookie, resolveRequestConfig(reqConfig)),
    fetchShareSettings: (reqConfig) => fetchDouyinShareSettings(resolveRequestConfig(reqConfig)),
    fetchShareCarrierParse: (options, reqConfig) => fetchDouyinShareCarrierParse(options, resolveRequestConfig(reqConfig)),
    fetchDanmakuList: (options, reqConfig?: RequestConfig) => fetchDanmakuList(options, cookie, resolveRequestConfig(reqConfig)),

    // 评论
    fetchWorkComments: (options, reqConfig?: RequestConfig) => fetchWorkComments(options, cookie, resolveRequestConfig(reqConfig)),
    fetchCommentReplies: (options, reqConfig?: RequestConfig) => fetchCommentReplies(options, cookie, resolveRequestConfig(reqConfig)),

    // 用户
    fetchUserProfile: (options, reqConfig?: RequestConfig) => fetchUserProfile(options, cookie, resolveRequestConfig(reqConfig)),
    fetchUserVideoList: (options, reqConfig?: RequestConfig) => fetchUserVideoList(options, cookie, resolveRequestConfig(reqConfig)),
    fetchUserFavoriteList: (options, reqConfig?: RequestConfig) => fetchUserFavoriteList(options, cookie, resolveRequestConfig(reqConfig)),
    fetchUserRecommendList: (options, reqConfig?: RequestConfig) => fetchUserRecommendList(options, cookie, resolveRequestConfig(reqConfig)),

    // 搜索
    searchContent: (options, reqConfig?: RequestConfig) => searchContent(options, cookie, resolveRequestConfig(reqConfig)),

    // 其他
    fetchMusicInfo: (options, reqConfig?: RequestConfig) => fetchMusicInfo(options, cookie, resolveRequestConfig(reqConfig)),
    fetchLiveRoomInfo: (options, reqConfig?: RequestConfig) => fetchLiveRoomInfo(options, cookie, resolveRequestConfig(reqConfig)),
    fetchEmojiList: (options, reqConfig?: RequestConfig) => fetchEmojiList(options, cookie, resolveRequestConfig(reqConfig)),
  }
}
