type CommentPageParams = {
  note_id: string
  cursor?: string
  xsec_token: string
  /** 目标评论数，省略时只请求一页 */
  number?: number
}

/** 小红书 API 方法参数映射 */
export interface XiaohongshuMethodOptionsMap {
  NoteParams: {
    methodType: 'noteDetail'
    /** 笔记ID */
    note_id: string
    /** 反爬的 X-Sec-Token 可从web地址中获取 */
    xsec_token: string
  }
  CommentParams: CommentPageParams & {
    methodType: 'noteComments'
  }
  SubCommentParams: CommentPageParams & {
    methodType: 'subComments'
    root_comment_id: string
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
  subComments: XiaohongshuMethodOptionsMap['SubCommentParams']
  emojiList: XiaohongshuMethodOptionsMap['EmojiListParams']
}
