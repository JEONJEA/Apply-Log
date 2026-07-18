import type { StageStatus } from './types'

export const stageStatusLabel: Record<StageStatus, string> = {
  PENDING: '예정',
  IN_PROGRESS: '진행 중',
  PASSED: '합격',
  FAILED: '불합격',
  SKIPPED: '건너뜀',
}

export const stageStatusOptions = Object.entries(stageStatusLabel).map(([value, label]) => ({
  value: value as StageStatus,
  label,
}))
