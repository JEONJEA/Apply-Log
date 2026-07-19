import type { JobPostingAttachmentType } from './types'

export const attachmentTypeLabel: Record<JobPostingAttachmentType, string> = {
  SCREENSHOT: '화면 캡처', PDF: 'PDF', TEXT: '텍스트 자료', OTHER: '기타',
}
