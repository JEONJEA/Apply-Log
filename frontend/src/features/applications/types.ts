export type ApplicationHalf = 'FIRST_HALF' | 'SECOND_HALF'
export type EmploymentType = 'FULL_TIME' | 'INTERN' | 'CONTRACT' | 'PART_TIME' | 'OTHER'
export type ApplicationStatus = 'PLANNED' | 'APPLIED' | 'IN_PROGRESS' | 'PASSED' | 'FAILED' | 'WITHDRAWN'

export interface ApplicationSummary {
  id: string
  jobPostingId: string
  companyId: string
  companyName: string
  jobPostingTitle: string
  position: string
  applicationYear: number
  half: ApplicationHalf
  employmentType: EmploymentType
  appliedAt: string | null
  status: ApplicationStatus
  createdAt: string
  updatedAt: string
}

export interface ApplicationJobPostingSummary {
  id: string
  companyId: string
  companyName: string
  title: string
  position: string
}

export interface ApplicationDetail {
  id: string
  jobPosting: ApplicationJobPostingSummary
  applicationYear: number
  half: ApplicationHalf
  employmentType: EmploymentType
  appliedAt: string | null
  status: ApplicationStatus
  memo: string | null
  createdAt: string
  updatedAt: string
}

export interface ApplicationCreateInput {
  jobPostingId: string
  applicationYear: number
  half: ApplicationHalf
  employmentType: EmploymentType
  appliedAt: string | null
  status: ApplicationStatus
  memo: string | null
}

export type ApplicationUpdateInput = Omit<ApplicationCreateInput, 'jobPostingId'>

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
