import { z } from 'zod'

export const applicationSchema = z.object({
  jobPostingId: z.string(),
  applicationYear: z.string().refine((value) => !value || /^\d{4}$/.test(value), '지원 연도는 4자리로 입력해 주세요.'),
  half: z.union([z.enum(['FIRST_HALF', 'SECOND_HALF']), z.literal('')]),
  employmentType: z.union([z.enum(['FULL_TIME', 'INTERN', 'CONTRACT', 'PART_TIME', 'OTHER']), z.literal('')]),
  appliedAt: z.string(),
  status: z.union([z.enum(['PLANNED', 'APPLIED', 'IN_PROGRESS', 'PASSED', 'FAILED', 'WITHDRAWN']), z.literal('')]),
  memo: z.string(),
})

export type ApplicationFormValues = z.infer<typeof applicationSchema>
