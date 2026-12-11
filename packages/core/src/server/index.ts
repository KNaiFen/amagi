/**
 * Amagi 客户端模块
 *
 * 创建绑定 Cookie 和请求配置的客户端
 *
 * @module server
 */

import { amagiEvents } from 'amagi/model/events'
import type { AmagiEventMap, AmagiEventType } from 'amagi/model/events'
import { createBoundBilibiliFetcher, createBoundDouyinFetcher, createBoundKuaishouFetcher, createBoundXiaohongshuFetcher } from 'amagi/model/fetchers'
import { bilibiliUtils, douyinUtils, kuaishouUtils, xiaohongshuUtils } from 'amagi/platform'
import type { AxiosRequestConfig } from 'axios'

import { normalizeClientRequestConfig } from './request-config'

/**
 * 请求配置选项接口
 */
export type RequestConfig = Omit<AxiosRequestConfig, 'url' | 'method' | 'data'>

/**
 * Cookie配置选项接口
 */
export type CookieConfig = {
  /** 抖音Cookie */
  douyin?: string
  /** B站Cookie */
  bilibili?: string
  /** 快手Cookie */
  kuaishou?: string
  /** 小红书Cookie */
  xiaohongshu?: string
}

/**
 * 客户端配置选项接口
 */
export type Options = {
  /** Cookie配置 */
  cookies?: CookieConfig
  /** 请求配置 */
  request?: RequestConfig
}

/**
 * 创建Amagi客户端实例
 * @param options - 客户端配置选项，包含Cookie和请求配置
 * @returns 绑定 Cookie 的平台工具和 fetcher
 */
export const createAmagiClient = (options?: Options) => {
  const douyinCookie = options?.cookies?.douyin ?? ''
  const bilibiliCookie = options?.cookies?.bilibili ?? ''
  const kuaishouCookie = options?.cookies?.kuaishou ?? ''
  const xiaohongshuCookie = options?.cookies?.xiaohongshu ?? ''
  const requestConfig = normalizeClientRequestConfig(options?.request)

  return {
    /** 事件系统 */
    events: amagiEvents,
    /**
     * 注册事件监听器
     * @param event - 事件名称
     * @param listener - 事件处理函数
     */
    on: <K extends AmagiEventType>(event: K, listener: (data: AmagiEventMap[K]) => void) => amagiEvents.on(event, listener),
    /**
     * 注册一次性事件监听器
     * @param event - 事件名称
     * @param listener - 事件处理函数 (只触发一次)
     */
    once: <K extends AmagiEventType>(event: K, listener: (data: AmagiEventMap[K]) => void) => amagiEvents.once(event, listener),

    douyin: {
      ...douyinUtils,
      /** fetcher */
      fetcher: createBoundDouyinFetcher(douyinCookie, requestConfig)
    },
    bilibili: {
      ...bilibiliUtils,
      /** fetcher */
      fetcher: createBoundBilibiliFetcher(bilibiliCookie, requestConfig)
    },
    kuaishou: {
      ...kuaishouUtils,
      /** fetcher */
      fetcher: createBoundKuaishouFetcher(kuaishouCookie, requestConfig)
    },
    xiaohongshu: {
      ...xiaohongshuUtils,
      /** fetcher */
      fetcher: createBoundXiaohongshuFetcher(xiaohongshuCookie, requestConfig)
    }
  }
}

// 导出默认客户端创建函数
export default createAmagiClient
