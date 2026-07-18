export type StageStatus = 'PENDING' | 'IN_PROGRESS' | 'PASSED' | 'FAILED' | 'SKIPPED'

export interface RecruitmentStage {
  id: string
  applicationId: string
  name: string
  sequence: number
  scheduledAt: string | null
  completedAt: string | null
  status: StageStatus
  memo: string | null
  createdAt: string
  updatedAt: string
}

export interface RecruitmentStageInput {
  name: string
  sequence: number
  scheduledAt: string | null
  completedAt: string | null
  status: StageStatus
  memo: string | null
}

export type RecruitmentStageUpdateInput = Partial<RecruitmentStageInput>
