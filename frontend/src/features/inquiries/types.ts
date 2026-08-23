import type { PageResponse } from '../../api/types'

export type InquiryStatus = 'RECEIVED' | 'IN_PROGRESS' | 'ANSWERED' | 'RESOLVED'
export type InquiryMessageRole = 'USER' | 'ADMIN'

export interface Inquiry {
  id: string
  title: string
  content: string
  status: InquiryStatus
  adminAnswer: string | null
  answeredAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminInquiry extends Inquiry {
  userId: string
  userEmail: string | null
  userName: string
  answeredBy: string | null
}

export interface InquiryMessage {
  id: string
  inquiryId: string
  senderUserId: string
  senderRole: InquiryMessageRole
  content: string
  createdAt: string
}

export interface InquiryMessagePage {
  content: InquiryMessage[]
  hasPrevious: boolean
  hasNext: boolean
  oldestId: string | null
  newestId: string | null
}

export interface InquiryListParams {
  page: number
  size?: number
  sort?: string
}

export type InquiryPage = PageResponse<Inquiry>
export type AdminInquiryPage = PageResponse<AdminInquiry>
