/**
 * 小红书 API 方法参数映射
 */
export interface XiaohongshuMethodOptionsMap {
  NoteParams: {
    methodType: 'noteDetail'
    /** 笔记ID */
    note_id: string
    /** 反爬的 X-Sec-Token 可从web地址中获取 */
    xsec_token: string
  }
  CommentParams: {
    methodType: 'noteComments'
    /** 笔记ID */
    note_id: string
    /** 游标 */
    cursor?: string
    /** 反爬的 X-Sec-Token 可从web地址中获取 */
    xsec_token: string
  }
  EmojiListParams: {
    methodType: 'emojiList'
  }
}

/**
 * 小红书方法类型到参数的映射
 */
export type XiaohongshuMethodOptMap = {
  noteDetail: XiaohongshuMethodOptionsMap['NoteParams']
  noteComments: XiaohongshuMethodOptionsMap['CommentParams']
  emojiList: XiaohongshuMethodOptionsMap['EmojiListParams']
}
