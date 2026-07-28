export interface Company {
  id: string
  name: string
  memo: string | null
  createdAt: string
  updatedAt: string
}

export interface CompanyInput {
  name: string
  memo: string | null
}

export interface CompanyListParams {
  name?: string
  page: number
  size?: number
  sort?: string
}

export interface CompanyDeletionPreview {
  companyId: string
  companyName: string
  jobPostingCount: number
  applicationCount: number
  recruitmentStageCount: number
  coverLetterQuestionCount: number
  coverLetterAnswerCount: number
  submissionFileCount: number
  jobPostingAttachmentCount: number
  retentionDays: number
  purgeAt: string
}

export interface CompanyTrashResult {
  deletionGroupId: string
  companyId: string
  companyName: string
  deletedAt: string
  purgeAt: string
  retentionDays: number
}
