import { CryptoConfig } from './xhshow'

/**
 * 小红书 Web 端运行时版本号（对齐上游实测基线）：
 * - `DATA_WEB_BUILD` 决定游客 `webBuild` 与 `x-s-common` 中 `x4` 的默认值
 * - `DATA_SDK_VERSION` 决定 `webprofile` 的 `sdkVersion`
 *
 * 注意：不覆盖 `SIGNATURE_XSCOMMON_TEMPLATE`（保留内置 `x12` 动态时间戳 getter），
 * 且不调用 `forUserAgent()` 以维持默认 `"Windows"` 平台指纹。
 */
const WEB_BUILD = '6.57.2'
const SDK_VERSION = '4.4.3'

export const createXiaohongshuCryptoConfig = (): CryptoConfig =>
  new CryptoConfig().withOverrides({
    DATA_WEB_BUILD: WEB_BUILD,
    DATA_SDK_VERSION: SDK_VERSION
  })
