export interface FieldError { field: string; reason: string }
export interface ApiErrorResponse {
  status: number
  code: string
  message: string
  path: string
  fieldErrors: FieldError[]
}
export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}
