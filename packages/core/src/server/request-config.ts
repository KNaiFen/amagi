import type { RequestConfig } from './index'

const cloneHeaders = (headers?: RequestConfig['headers']) => {
  return headers ? { ...headers } : undefined
}

export const normalizeClientRequestConfig = (
  requestConfig: RequestConfig = {}
): RequestConfig => {
  return {
    ...requestConfig,
    headers: cloneHeaders(requestConfig.headers),
    proxy: requestConfig.proxy ?? false
  }
}

export const mergeRequestConfig = (
  baseConfig?: RequestConfig,
  overrideConfig?: RequestConfig
): RequestConfig => {
  const normalizedBase = normalizeClientRequestConfig(baseConfig)
  if (!overrideConfig) {
    return normalizedBase
  }

  return {
    ...normalizedBase,
    ...overrideConfig,
    headers: {
      ...(normalizedBase.headers ?? {}),
      ...(overrideConfig.headers ?? {})
    },
    proxy: overrideConfig.proxy ?? normalizedBase.proxy ?? false
  }
}
