import type { ApplicationHalf, ApplicationStatus, EmploymentType } from './types'

export const applicationHalfOptions: { value: ApplicationHalf; label: string }[] = [
  { value: 'FIRST_HALF', label: '상반기' },
  { value: 'SECOND_HALF', label: '하반기' },
]

export const employmentTypeOptions: { value: EmploymentType; label: string }[] = [
  { value: 'FULL_TIME', label: '정규직' },
  { value: 'INTERN', label: '인턴' },
  { value: 'CONTRACT', label: '계약직' },
  { value: 'PART_TIME', label: '파트타임' },
  { value: 'OTHER', label: '기타' },
]

export const applicationStatusOptions: { value: ApplicationStatus; label: string }[] = [
  { value: 'PLANNED', label: '지원 예정' },
  { value: 'APPLIED', label: '지원 완료' },
  { value: 'IN_PROGRESS', label: '전형 진행 중' },
  { value: 'PASSED', label: '최종 합격' },
  { value: 'FAILED', label: '탈락' },
  { value: 'WITHDRAWN', label: '지원 포기' },
]

export const applicationHalfLabel = Object.fromEntries(applicationHalfOptions.map((option) => [option.value, option.label])) as Record<ApplicationHalf, string>
export const employmentTypeLabel = Object.fromEntries(employmentTypeOptions.map((option) => [option.value, option.label])) as Record<EmploymentType, string>
export const applicationStatusLabel = Object.fromEntries(applicationStatusOptions.map((option) => [option.value, option.label])) as Record<ApplicationStatus, string>
