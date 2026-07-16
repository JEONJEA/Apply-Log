import axios from 'axios'
import type { ApiErrorResponse } from './types'

export function getApiError(error: unknown): ApiErrorResponse | null {
  return axios.isAxiosError<ApiErrorResponse>(error) ? (error.response?.data ?? null) : null
}
