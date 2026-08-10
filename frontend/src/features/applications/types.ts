export type ApplicationHalf = 'FIRST_HALF' | 'SECOND_HALF'
export type EmploymentType = 'FULL_TIME' | 'INTERN' | 'CONTRACT' | 'PART_TIME' | 'OTHER'
export type ApplicationStatus = 'PLANNED' | 'APPLIED' | 'IN_PROGRESS' | 'PASSED' | 'FAILED' | 'WITHDRAWN'
export type StageStatus = 'PENDING' | 'IN_PROGRESS' | 'PASSED' | 'FAILED' | 'SKIPPED'

export interface ApplicationNextStage {
  stageId: string
  name: string
  scheduledAt: string
  status: StageStatus
}

export interface ApplicationSummary {
  id: string
  jobPostingId: string | null
  companyId: string | null
  companyName: string | null
  temporaryTitle: string | null
  pageTitle?: string | null
  companyNameSnapshot?: string | null
  positionSnapshot?: string | null
  jobPostingTitle: string | null
  position: string | null
  applicationYear: number | null
  half: ApplicationHalf | null
  employmentType: EmploymentType | null
  appliedAt: string | null
  status: ApplicationStatus | null
  recruitmentStartAt: string | null
  recruitmentDeadlineAt: string | null
  nextStage: ApplicationNextStage | null
  createdAt: string
  updatedAt: string
}

export interface ApplicationJobPostingSummary {
  id: string
  companyId: string
  companyName: string
  title: string | null
  position: string | null
}

export interface ApplicationDetail {
  id: string
  jobPosting: ApplicationJobPostingSummary | null
  temporaryTitle: string | null
  pageTitle?: string | null
  companyNameSnapshot?: string | null
  positionSnapshot?: string | null
  applicationYear: number | null
  half: ApplicationHalf | null
  employmentType: EmploymentType | null
  appliedAt: string | null
  status: ApplicationStatus | null
  memo: string | null
  createdAt: string
  updatedAt: string
}

export interface ApplicationCreateInput {
  jobPostingId: string | null
  temporaryTitle?: string | null
  pageTitle?: string | null
  companyNameSnapshot?: string | null
  positionSnapshot?: string | null
  applicationYear: number | null
  half: ApplicationHalf | null
  employmentType: EmploymentType | null
  appliedAt: string | null
  status: ApplicationStatus | null
  memo: string | null
}

export type ApplicationUpdateInput = Partial<Omit<ApplicationCreateInput, 'jobPostingId'>>

export interface ApplicationListParams {
  year?: number
  half?: ApplicationHalf
  companyName?: string
  position?: string
  status?: ApplicationStatus[]
  employmentType?: EmploymentType[]
  page: number
  size?: number
  sort?: string
}
