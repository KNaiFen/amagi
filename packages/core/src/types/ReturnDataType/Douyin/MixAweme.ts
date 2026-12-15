interface MixImage {
  url_list: string[]
}

export interface MixAwemeItem {
  aweme_id: string
  desc?: string
  duration?: number
  mix_info?: {
    mix_name: string
    cover_url?: MixImage
    statis?: { current_episode?: number, total_episode?: number, updated_to_episode?: number, play_vv?: number }
  }
  author?: {
    nickname?: string
    avatar_thumb?: MixImage
    short_id?: string
    unique_id?: string
    follower_count?: number
    enterprise_verify_reason?: string
    custom_verify?: string
  }
  video?: { cover?: MixImage, origin_cover?: MixImage, duration?: number }
  statistics?: { play_count?: number, digg_count?: number, collect_count?: number }
}

export interface MixAweme {
  aweme_list: MixAwemeItem[]
  cursor: number
  has_more: 0 | 1
  status_code: number
  incomplete?: boolean
}
