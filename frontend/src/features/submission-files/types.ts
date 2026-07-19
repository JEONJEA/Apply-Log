export type SubmissionFileType = 'RESUME' | 'COVER_LETTER' | 'PORTFOLIO' | 'CAREER_DESCRIPTION' | 'CERTIFICATE' | 'OTHER'

export type SubmissionFile = {
  id: string
  applicationId: string
  fileType: SubmissionFileType
  originalFileName: string
  contentType: string
  fileSize: number
  description: string | null
  createdAt: string
  updatedAt: string
  downloadUrl: string
}

export type SubmissionFileUpdate = { fileType?: SubmissionFileType; description?: string | null }
