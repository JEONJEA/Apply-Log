export interface TrashCompany {
  rootType?: 'COMPANY' | 'APPLICATION'
  deletionGroupId: string
  companyId: string
  companyName: string
  deletedAt: string
  purgeAt: string
  remainingDays: number
  jobPostingCount: number
  applicationCount: number
  recruitmentStageCount: number
  coverLetterQuestionCount: number
  coverLetterAnswerCount: number
  submissionFileCount: number
  jobPostingAttachmentCount: number
  fileCount: number
  restorable: boolean
}

export interface RestoreResult {
  deletionGroupId: string
  companyId: string
  companyName: string
  message: string
}
