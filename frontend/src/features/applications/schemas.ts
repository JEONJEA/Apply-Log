import { z } from 'zod'

export const applicationSchema = z.object({
  jobPostingId: z.string(),
  applicationYear: z.string().regex(/^\d{4}$/, '지원 연도는 4자리로 입력해 주세요.'),
  half: z.enum(['FIRST_HALF', 'SECOND_HALF'], { message: '반기를 선택해 주세요.' }),
  employmentType: z.enum(['FULL_TIME', 'INTERN', 'CONTRACT', 'PART_TIME', 'OTHER'], { message: '고용 형태를 선택해 주세요.' }),
  appliedAt: z.string(),
  status: z.enum(['PLANNED', 'APPLIED', 'IN_PROGRESS', 'PASSED', 'FAILED', 'WITHDRAWN'], { message: '지원 상태를 선택해 주세요.' }),
  memo: z.string(),
})

export type ApplicationFormValues = z.infer<typeof applicationSchema>
