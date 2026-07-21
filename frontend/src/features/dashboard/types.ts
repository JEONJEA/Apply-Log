import type { ApplicationHalf, ApplicationStatus, EmploymentType } from '../applications/types'
import type { StageStatus } from '../recruitment-stages/types'

export interface DashboardSummary {
  totalApplications: number
  plannedApplications: number
  activeApplications: number
  passedApplications: number
  failedApplications: number
  withdrawnApplications: number
}

export interface ApplicationStatusCount {
  status: ApplicationStatus
  count: number
}

export interface UpcomingDeadline {
  jobPostingId: string
  companyId: string
  companyName: string | null
  title: string
  position: string
  deadline: string
  applicationExists: boolean
}

export interface UpcomingStage {
  stageId: string
  applicationId: string
  stageName: string
  stageStatus: StageStatus
  scheduledAt: string
  companyName: string
  jobPostingTitle: string | null
  position: string | null
}

export interface RecentApplication {
  applicationId: string
  companyName: string
  jobPostingTitle: string | null
  position: string | null
  applicationYear: number | null
  half: ApplicationHalf | null
  employmentType: EmploymentType | null
  status: ApplicationStatus | null
  appliedAt: string | null
  updatedAt: string
}

export interface DashboardResponse {
  summary: DashboardSummary
  applicationStatusCounts: ApplicationStatusCount[]
  upcomingDeadlines: UpcomingDeadline[]
  upcomingStages: UpcomingStage[]
  recentApplications: RecentApplication[]
}
