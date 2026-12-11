/**
 * 小红书 Fetcher 接口定义
 * @module fetchers/xiaohongshu/types
 */

import { XiaohongshuReturnTypeMap } from 'amagi/types'

import type { BoundMethodOverload, BoundNoParamMethodOverload, MethodOverload, NoParamMethodOverload } from '../shared/overload-types'
import type { BaseRequestOptions } from '../types'

/** 小红书笔记详情请求参数 */
export interface XiaohongshuNoteDetailOptions extends BaseRequestOptions {
  /** 笔记 ID，如 `64a1b2c3d4e5f6` */
  note_id: string
  /** xsec_token，从笔记链接或首页获取，必填 */
  xsec_token: string
}

/** 小红书评论请求参数 */
export interface XiaohongshuCommentsOptions extends BaseRequestOptions {
  /** 笔记 ID */
  note_id: string
  /** 游标，用于翻页 */
  cursor?: string
  /** xsec_token，从笔记链接或首页获取，必填 */
  xsec_token: string
}

/**
 * 小红书 Fetcher 接口定义
 * 包含所有小红书 API 方法的类型签名
 */
export interface IXiaohongshuFetcher {

  /** 获取小红书笔记详情 */
  fetchNoteDetail: MethodOverload<XiaohongshuNoteDetailOptions, XiaohongshuReturnTypeMap['noteDetail']>

  /** 获取小红书笔记评论数据 */
  fetchNoteComments: MethodOverload<XiaohongshuCommentsOptions, XiaohongshuReturnTypeMap['noteComments']>

  /** 获取小红书表情列表 */
  fetchEmojiList: NoParamMethodOverload<XiaohongshuReturnTypeMap['emojiList']>
}

/**
 * 绑定了 Cookie 的小红书 Fetcher 接口
 * 调用方法时无需传递 cookie 参数
 */
export interface IBoundXiaohongshuFetcher {

  /** 获取小红书笔记详情 */
  fetchNoteDetail: BoundMethodOverload<XiaohongshuNoteDetailOptions, XiaohongshuReturnTypeMap['noteDetail']>

  /** 获取小红书笔记评论数据 */
  fetchNoteComments: BoundMethodOverload<XiaohongshuCommentsOptions, XiaohongshuReturnTypeMap['noteComments']>

  /** 获取小红书表情列表 */
  fetchEmojiList: BoundNoParamMethodOverload<XiaohongshuReturnTypeMap['emojiList']>
}
