import type { AnswerStatus } from './types'

export const answerStatusLabel: Record<AnswerStatus, string> = {
  DRAFT: '임시 저장',
  SUBMITTED: '제출 완료',
}

export const answerStatusOptions = Object.entries(answerStatusLabel).map(([value, label]) => ({
  value: value as AnswerStatus,
  label,
}))
