import { amagiAPIErrorCode, type ErrorDetail } from '../types/NetworksConfigType'
import type { APIErrorType } from '../types'
import type { ErrorResult } from '../validation'

export const unwrapNetworkError = ({ error }: ErrorResult, requestType: string) => ({
  ...error,
  amagiError: { ...error.amagiError, requestType }
})

export const createRequestError = (
  code: number | string,
  data: unknown,
  amagiError: ErrorDetail,
  amagiMessage = amagiError.errorDescription
): APIErrorType => ({ code, data, amagiError, amagiMessage })

export const isRequestError = (value: unknown): value is APIErrorType =>
  value !== null && typeof value === 'object' && 'amagiError' in value

export const normalizeUnknownError = (error: unknown, requestType: string, requestUrl = '') =>
  createRequestError(amagiAPIErrorCode.UNKNOWN, null, {
    errorDescription: error instanceof Error ? error.message : '未知错误',
    requestType,
    requestUrl
  })
