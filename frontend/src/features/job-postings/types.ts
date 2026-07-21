export interface JobPostingSummary {
  id: string
  companyId: string
  companyName: string
  title: string | null
  position: string | null
  recruitmentStartAt: string | null
  recruitmentDeadlineAt: string | null
  sourceUrl: string | null
  createdAt: string
  updatedAt: string
}
export interface JobPostingDetail extends JobPostingSummary { originalContent: string | null }
export interface JobPostingInput {
  companyId: string
  title: string | null
  position: string | null
  recruitmentStartAt: string | null
  recruitmentDeadlineAt: string | null
  sourceUrl: string | null
  originalContent: string | null
}
export interface JobPostingListParams {
  companyId?: string
  title?: string
  position?: string
  deadlineFrom?: string
  deadlineTo?: string
  page: number
  size?: number
  sort?: string
}
