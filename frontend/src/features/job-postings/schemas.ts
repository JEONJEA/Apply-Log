import { z } from 'zod'

export const jobPostingSchema = z.object({
  companyId: z.string().min(1, '기업을 선택해 주세요.'),
  title: z.string().trim().max(255),
  position: z.string().trim().max(200),
  recruitmentStartAt: z.string(),
  recruitmentDeadlineAt: z.string(),
  sourceUrl: z.string().trim().refine((value) => !value || /^https?:\/\/[^\s]+$/i.test(value), '올바른 HTTP 또는 HTTPS URL을 입력해 주세요.'),
  originalContent: z.string(),
}).refine((value) => !value.recruitmentStartAt
  || new Date(value.recruitmentStartAt).getTime() < new Date(value.recruitmentDeadlineAt).getTime(), {
  path: ['recruitmentStartAt'], message: '모집 시작 일시는 마감 일시보다 빨라야 합니다.',
})
export type JobPostingFormValues = z.infer<typeof jobPostingSchema>
