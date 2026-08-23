import { apiClient } from '../../api/client'
import type { PageResponse } from '../../api/types'
import type { AdminInquiry, Inquiry, InquiryListParams, InquiryMessage, InquiryMessagePage } from './types'

export interface InquiryCursorParams {
  beforeId?: string
  afterId?: string
  limit?: number
}

export async function listInquiries(params: InquiryListParams) {
  const { data } = await apiClient.get<PageResponse<Inquiry>>('/inquiries', { params })
  return data
}

export async function getInquiry(inquiryId: string) {
  const { data } = await apiClient.get<Inquiry>(`/inquiries/${inquiryId}`)
  return data
}

export async function createInquiry(input: { title: string; content: string }) {
  const { data } = await apiClient.post<Inquiry>('/inquiries', input)
  return data
}

export async function getInquiryMessages(inquiryId: string, params: InquiryCursorParams = {}, background = false) {
  const { data } = await apiClient.get<InquiryMessagePage>(`/inquiries/${inquiryId}/messages`, {
    params,
    headers: background ? { 'X-ApplyLog-Background': 'true' } : undefined,
  })
  return data
}

export async function sendInquiryMessage(inquiryId: string, content: string) {
  const { data } = await apiClient.post<InquiryMessage>(`/inquiries/${inquiryId}/messages`, { content })
  return data
}

export async function listAdminInquiries(params: InquiryListParams) {
  const { data } = await apiClient.get<PageResponse<AdminInquiry>>('/admin/inquiries', { params })
  return data
}

export async function getAdminInquiry(inquiryId: string) {
  const { data } = await apiClient.get<AdminInquiry>(`/admin/inquiries/${inquiryId}`)
  return data
}

export async function getAdminInquiryMessages(inquiryId: string, params: InquiryCursorParams = {}, background = false) {
  const { data } = await apiClient.get<InquiryMessagePage>(`/admin/inquiries/${inquiryId}/messages`, {
    params,
    headers: background ? { 'X-ApplyLog-Background': 'true' } : undefined,
  })
  return data
}

export async function sendAdminInquiryMessage(inquiryId: string, content: string) {
  const { data } = await apiClient.post<InquiryMessage>(`/admin/inquiries/${inquiryId}/messages`, { content })
  return data
}

export async function updateAdminInquiryStatus(inquiryId: string, status: Exclude<AdminInquiry['status'], 'ANSWERED'>) {
  const { data } = await apiClient.patch<AdminInquiry>(`/admin/inquiries/${inquiryId}/status`, { status })
  return data
}
