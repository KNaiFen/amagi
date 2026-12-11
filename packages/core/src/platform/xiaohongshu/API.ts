import { XiaohongshuMethodOptionsMap } from 'amagi/types/XiaohongshuAPIParams'

/**
 * 根据 XiaohongshuMethodOptionsMap 创建一个新的类型，去除每个字段中的 methodType
 */
export type XiaohongshuMethodOptionsWithoutMethodType = {
  [K in keyof XiaohongshuMethodOptionsMap]: Omit<XiaohongshuMethodOptionsMap[K], 'methodType'>
}

/**
 * 构建查询字符串
 * @param params - 参数对象
 * @returns 查询字符串
 */
const buildQueryString = (params: Record<string, any>): string => {
  return Object.entries(params)
    .filter(([_, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&')
}

/**
 * 小红书API地址配置
 */
export const xiaohongshuApiUrls = {

  /**
   * 获取单个笔记数据的接口地址
   * @param data - 请求参数
   * @returns 完整的接口URL
   */
  noteDetail (data: XiaohongshuMethodOptionsWithoutMethodType['NoteParams']) {
    return {
      apiPath: '/api/sns/web/v1/feed',
      Url: 'https://edith.xiaohongshu.com/api/sns/web/v1/feed',
      Body: {
        source_note_id: data.note_id,
        image_formats: ['jpg', 'webp', 'avif'],
        extra: {
          need_body_topic: '1'
        },
        xsec_source: 'pc_feed',
        xsec_token: data.xsec_token
      }
    }
  },

  /**
   * 获取评论数据的接口地址
   * @param data - 请求参数
   * @returns 完整的接口URL
   */
  noteComments (data: XiaohongshuMethodOptionsWithoutMethodType['CommentParams']) {
    const baseUrl = 'https://edith.xiaohongshu.com/api/sns/web/v2/comment/page'
    const params = {
      note_id: data.note_id,
      cursor: data.cursor ?? '',
      image_formats: ['jpg', 'webp', 'avif'].join(','),
      xsec_token: data.xsec_token
    }
    return {
      apiPath: '/api/sns/web/v2/comment/page',
      Url: `${baseUrl}?${buildQueryString(params)}`
    }
  },

  /**
   * 获取笔记表情列表的接口地址
   * @param data - 请求参数
   * @returns 完整的接口URL
   */
  emojiList (data: XiaohongshuMethodOptionsWithoutMethodType['EmojiListParams']) {
    return {
      apiPath: '/api/im/redmoji/detail',
      Url: 'https://edith.xiaohongshu.com/api/im/redmoji/detail'
    }
  },
}

/**
 * 创建小红书API URLs实例
 * @returns 小红书API URLs对象
 */
export const createXiaohongshuApiUrls = () => {
  return xiaohongshuApiUrls
}
