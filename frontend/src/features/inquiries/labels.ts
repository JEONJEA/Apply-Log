import type { InquiryStatus } from './types'

export const inquiryStatusLabels: Record<InquiryStatus, string> = {
  RECEIVED: '접수',
  IN_PROGRESS: '확인 중',
  ANSWERED: '답변 완료',
  RESOLVED: '해결',
}

export function inquiryStatusLabel(status: InquiryStatus) {
  return inquiryStatusLabels[status]
}
