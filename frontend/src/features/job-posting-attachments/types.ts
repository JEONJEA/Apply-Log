export type JobPostingAttachmentType = 'SCREENSHOT' | 'PDF' | 'TEXT' | 'OTHER'

export type JobPostingAttachment = {
  id: string
  jobPostingId: string
  attachmentType: JobPostingAttachmentType
  originalFileName: string
  contentType: string
  fileSize: number
  description: string | null
  createdAt: string
  updatedAt: string
  downloadUrl: string
}

export type JobPostingAttachmentUpdate = { attachmentType?: JobPostingAttachmentType; description?: string | null }
