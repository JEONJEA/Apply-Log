import type { SubmissionFileType } from './types'

export const submissionFileTypeLabel: Record<SubmissionFileType, string> = {
  RESUME: '이력서', COVER_LETTER: '자기소개서', PORTFOLIO: '포트폴리오',
  CAREER_DESCRIPTION: '경력기술서', CERTIFICATE: '자격증·증빙', OTHER: '기타',
}
