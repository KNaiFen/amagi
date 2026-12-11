/**
 * B站数据获取模块
 *
 * 提供 B站各类数据的获取功能，包括视频、评论、用户、番剧等
 *
 * 注意：为避免循环依赖，此文件直接从具体模块导入，而不是从平台 index 文件导入
 *
 * @module platform/bilibili/getdata
 */

import { emitLogError, emitLogInfo, emitLogWarn } from 'amagi/model/events'
import { fetchData, getHeadersAndData, isNetworkErrorResult } from 'amagi/model/networks'
import { createRequestError, normalizeUnknownError, unwrapNetworkError } from 'amagi/model/request-error'
import { getBilibiliDefaultConfig } from 'amagi/platform/defaultConfigs'
import { RequestConfig } from 'amagi/server'
import {
  BilibiliDataOptionsMap,
  BiliCheckQrcode
} from 'amagi/types'
import { amagiAPIErrorCode, bilibiliAPIErrorCode, ErrorDetail } from 'amagi/types/NetworksConfigType'
import { AxiosRequestConfig } from 'axios'

import { bilibiliApiUrls } from './API'
import { qtparam } from './qtparam'
import { av2bv } from './sign/bv2av'
import { parseDmSegMobileReply } from './sign/danmaku_proto'
import { wbi_sign } from './sign/wbi'

/**
 * B站数据获取函数
 *
 * @param data - 请求数据参数，包含 methodType 和对应的参数
 * @param cookie - 用户Cookie
 * @param requestConfig - 外部请求配置（优先级最高）
 * @returns 返回B站数据
 */
export const fetchBilibili = async <T extends keyof BilibiliDataOptionsMap> (
  data: BilibiliDataOptionsMap[T]['opt'],
  cookie?: string,
  requestConfig?: RequestConfig
) => {
  const baseRequestConfig = getBilibiliDefaultConfig(cookie, requestConfig)

  switch (data.methodType) {
    case 'videoInfo': {
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getVideoInfo({ bvid: data.bvid })
      })
      return result
    }

    case 'videoStream': {
      const baseUrl = bilibiliApiUrls.getVideoStream({ avid: data.avid, cid: data.cid })
      const sign = await qtparam(baseUrl, baseRequestConfig.headers?.Cookie as string)
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getVideoStream({ avid: data.avid, cid: data.cid }) + sign.QUERY
      })
      return result
    }

    case 'comments': {
      let { oid, number, type, mode, pagination_str, plat, seek_rpid, web_location } = data
      let fetchedComments: any[] = []
      const maxRequestCount = 100
      let requestCount = 0
      let tmpresp: any
      let nextPaginationStr = pagination_str
      let isEnd = false

      // 检查评论区状态
      const checkStatusUrl = bilibiliApiUrls.getCommentStatus({ oid, type })
      const checkStatusRes = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: checkStatusUrl
      })

      if (checkStatusRes.data === null) {
        emitLogError('评论区未开放')
        return {
          code: 404,
          message: '评论区未开放',
          data: null
        }
      }

      while (fetchedComments.length < Number(number ?? 20) && requestCount < maxRequestCount && !isEnd) {
        const baseUrl = bilibiliApiUrls.getComments({
          type,
          oid,
          mode: mode ?? 3,
          pagination_str: nextPaginationStr,
          plat: plat ?? 1,
          seek_rpid,
          web_location: web_location ?? '1315875'
        })

        const wbiSignQuery = await wbi_sign(baseUrl, baseRequestConfig.headers?.cookie as string)
        const finalUrl = baseUrl + wbiSignQuery

        const response = await GlobalGetData(data.methodType, {
          ...baseRequestConfig,
          url: finalUrl
        })

        tmpresp = response

        const currentComments = response.data?.replies ?? []
        fetchedComments.push(...currentComments)

        if (response.data?.cursor) {
          nextPaginationStr = response.data.cursor.pagination_reply?.next_offset
          isEnd = response.data.cursor.is_end
        } else {
          isEnd = true
        }

        requestCount++

        if (isEnd || currentComments.length === 0 || !nextPaginationStr) {
          emitLogInfo('已到达评论末尾或无更多评论')
          break
        }
      }

      const finalResponse = {
        ...tmpresp,
        data: {
          ...tmpresp.data,
          replies: Array.from(new Map(fetchedComments.map(item => [item.rpid, item])).values()).slice(0, Number(data.number ?? 20))
        }
      }
      return finalResponse
    }

    case 'emojiList': {
      return await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getEmojiList()
      })
    }

    case 'bangumiInfo': {
      let id = data.ep_id ?? data.season_id
      if (!id) {
        return false
      }
      const idType = id ? id.startsWith('ep') ? 'ep_id' : 'season_id' : 'ep_id'
      const newId = idType === 'ep_id' ? id.replace('ep', '') : id.replace('ss', '')
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getBangumiInfo({ [idType]: newId })
      })
      return result
    }

    case 'bangumiStream': {
      const baseUrl = bilibiliApiUrls.getBangumiStream({ cid: data.cid, ep_id: data.ep_id.replace('ep', '') })
      const sign = await qtparam(baseUrl, baseRequestConfig.headers?.cookie as string)
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getBangumiStream({ cid: data.cid, ep_id: data.ep_id.replace('ep', '') }) + sign.QUERY
      })
      return result
    }

    case 'userDynamicList': {
      const {
        host_mid,
        timezone_offset,
        web_location,
        deviceReqJson
      } = data
      const hasExternalReferer = requestConfig?.headers &&
        ('referer' in requestConfig.headers || 'Referer' in requestConfig.headers)
      const dynamicListUrl = bilibiliApiUrls.getUserDynamicList({
        host_mid,
        timezone_offset,
        web_location,
        deviceReqJson
      })

      const customHeaders = {
        ...baseRequestConfig.headers,
        Origin: 'https://space.bilibili.com',
        ...(!hasExternalReferer && { Referer: `https://space.bilibili.com/${host_mid}/dynamic` })
      }
      const wbiSignQuery = await wbi_sign(dynamicListUrl, baseRequestConfig.headers?.cookie)
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        headers: customHeaders,
        url: dynamicListUrl + wbiSignQuery
      })
      return result
    }

    case 'dynamicDetail': {
      const hasExternalReferer = requestConfig?.headers && 'referer' in requestConfig.headers

      const customHeaders = {
        ...baseRequestConfig.headers,
        ...(!hasExternalReferer && { Referer: undefined })
      }

      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        headers: customHeaders,
        url: bilibiliApiUrls.getDynamicDetail({ dynamic_id: data.dynamic_id })
      })
      return result
    }

    case 'userCard': {
      const { host_mid } = data
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getUserCard({ host_mid })
      })
      return result
    }

    case 'liveRoomInfo': {
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getLiveRoomInfo({ room_id: data.room_id })
      })
      return result
    }

    case 'liveRoomInit': {
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getLiveRoomInit({ room_id: data.room_id })
      })
      return result
    }

    case 'loginQrcode': {
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getLoginQrcode()
      })
      return result
    }

    case 'qrcodeStatus': {
      const url = bilibiliApiUrls.getQrcodeStatus({ qrcode_key: data.qrcode_key })
      try {
        const result = await getHeadersAndData<BiliCheckQrcode>({
          ...baseRequestConfig,
          url
        })

        if (isNetworkErrorResult(result)) return unwrapNetworkError(result, data.methodType)

        if (!result.data || typeof result.data !== 'object') {
          return createRequestError(amagiAPIErrorCode.UNKNOWN, result.data, {
            errorDescription: '二维码状态接口返回内容格式异常', requestType: data.methodType, requestUrl: url
          })
        }

        if (result.data.code !== 0) {
          const errorMessage = bilibiliErrorCodeMap[String(result.data.code) as keyof typeof bilibiliErrorCodeMap] || result.data.message || '未知错误'
          const Err: ErrorDetail = {
            errorDescription: `获取响应数据失败！原因：${errorMessage}！`,
            requestType: data.methodType,
            requestUrl: url
          }
          return {
            code: result.data.code,
            data: result.data,
            amagiError: Err
          }
        }

        return {
          code: 0,
          data: {
            data: result.data.data,
            headers: result.headers
          },
          message: '0'
        }
      } catch (error) {
        return normalizeUnknownError(error, data.methodType, url)
      }
    }

    case 'loginStatus': {
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getLoginStatus()
      })
      return result
    }

    case 'avToBv': {
      const result = av2bv(Number(data.avid.toString().replace(/^av/i, '')))
      return {
        code: 0,
        message: 'success',
        data: {
          bvid: result
        }
      }
    }

    case 'articleContent': {
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getArticleContent({ id: data.id })
      })
      return result
    }

    case 'articleInfo': {
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        url: bilibiliApiUrls.getArticleInfo({ id: data.id })
      })
      return result
    }

    case 'captchaFromVoucher': {
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        method: 'POST',
        url: bilibiliApiUrls.getCaptchaFromVoucher(data).Url,
        data: bilibiliApiUrls.getCaptchaFromVoucher(data).Body
      })
      return result
    }

    case 'validateCaptcha': {
      const result = await GlobalGetData(data.methodType, {
        ...baseRequestConfig,
        method: 'POST',
        url: bilibiliApiUrls.validateCaptcha(data).Url,
        data: bilibiliApiUrls.validateCaptcha(data).Body
      })
      return result
    }

    case 'videoDanmaku': {
      const url = bilibiliApiUrls.getVideoDanmaku({ cid: data.cid, segment_index: data.segment_index })
      try {
        const response = await fetchData({
          ...baseRequestConfig,
          url,
          responseType: 'arraybuffer'
        })

        if (isNetworkErrorResult(response)) return unwrapNetworkError(response, data.methodType)

        const danmakuData = parseDmSegMobileReply(response)

        return {
          code: 0,
          message: 'success',
          data: {
            elems: danmakuData.elems
          }
        }
      } catch (error) {
        return normalizeUnknownError(error, data.methodType, url)
      }
    }

    default:
      emitLogWarn(`未知的B站数据接口：「${(data as any).methodType}」`)
      return null
  }
}

/**
 * 获取数据
 *
 * @param type - 请求类型
 * @param options - 网络请求配置
 * @returns 返回数据或错误详情
 */
const GlobalGetData = async (type: string, options: AxiosRequestConfig) => {
  const requestUrl = options.url ?? ''
  try {
    const result = await fetchData(options)
    if (isNetworkErrorResult(result)) return unwrapNetworkError(result, type)

    if (result === null || result === undefined || typeof result !== 'object' || Array.isArray(result)) {
      const reason = result == null || result === ''
        ? '接口返回内容为空，你的B站ck可能已经失效！'
        : '接口返回内容格式异常'
      const amagiMessage = '获取响应数据失败！原因：' + reason
      emitLogWarn(amagiMessage)
      return createRequestError(bilibiliAPIErrorCode.RISK_CONTROL_FAILED, result, {
        errorDescription: amagiMessage, requestType: type, requestUrl
      })
    }

    const payload = 'data' in result ? result.data : result.result
    const hasPayload = payload != null && (typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).length > 0)
    if (result.code === 0 && hasPayload) return result

    const responseCode = result.code
    const errorMessage = bilibiliErrorCodeMap[responseCode as keyof typeof bilibiliErrorCodeMap] ||
      (responseCode === 0 ? '请求成功但无返回内容' : (result.message ?? '未知错误'))
    const amagiMessage = '获取响应数据失败！原因：' + errorMessage + '！'
    emitLogWarn(amagiMessage, { requestType: type, requestUrl, responseCode })
    return createRequestError(responseCode || amagiAPIErrorCode.UNKNOWN, result, {
      errorDescription: amagiMessage, requestType: type, requestUrl, responseCode
    })
  } catch (error) {
    return normalizeUnknownError(error, type, requestUrl)
  }
}

/**
 * 哔哩哔哩API官方HTTP请求错误码
 */
export const bilibiliErrorCodeMap = {
  '-1': '应用程序不存在或已被封禁',
  '-2': 'Access Key 错误',
  '-3': 'API 校验密匙错误',
  '-4': '调用方对该 Method 没有权限',
  '-101': '账号未登录',
  '-102': '账号被封停',
  '-103': '积分不足',
  '-104': '硬币不足',
  '-105': '验证码错误',
  '-106': '账号非正式会员或在适应期',
  '-107': '应用不存在或者被封禁',
  '-108': '未绑定手机',
  '-110': '未绑定手机',
  '-111': 'csrf 校验失败',
  '-112': '系统升级中',
  '-113': '账号尚未实名认证',
  '-114': '请先绑定手机',
  '-115': '请先完成实名认证',
  '-304': '木有改动',
  '-307': '撞车跳转',
  '-352': '风控校验失败 (UA 或 wbi 参数不合法)',
  '-400': '请求错误',
  '-401': '未认证 (或非法请求)',
  '-403': '访问权限不足',
  '-404': '啥都木有',
  '-405': '不支持该方法',
  '-409': '冲突',
  '-412': '请求被拦截 (客户端 ip 被服务端风控)',
  '-500': '服务器错误',
  '-503': '过载保护,服务暂不可用',
  '-504': '服务调用超时',
  '-509': '超出限制',
  '-616': '上传文件不存在',
  '-617': '上传文件太大',
  '-625': '登录失败次数太多',
  '-626': '用户不存在',
  '-628': '密码太弱',
  '-629': '用户名或密码错误',
  '-632': '操作对象数量限制',
  '-643': '被锁定',
  '-650': '用户等级太低',
  '-652': '重复的用户',
  '-658': 'Token 过期',
  '-662': '密码时间戳过期',
  '-688': '地理区域限制',
  '-689': '版权限制',
  '-701': '扣节操失败',
  '-799': '请求过于频繁，请稍后再试',
  '-8888': '对不起，服务器开小差了~ (ಥ﹏ಥ)',
  100000: '验证码获取失败',
  100003: '验证码过期'
}
