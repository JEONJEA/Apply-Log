import { z } from 'zod'

export const recruitmentStageSchema = z.object({
  name: z.string().trim().min(1, '단계명을 입력해 주세요.').max(255, '단계명은 255자 이하여야 합니다.'),
  sequence: z.string()
    .regex(/^\d+$/, '전형 순서는 1 이상의 정수로 입력해 주세요.')
    .refine((value) => Number(value) >= 1, '전형 순서는 1 이상이어야 합니다.'),
  scheduledAt: z.string(),
  completedAt: z.string(),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'PASSED', 'FAILED', 'SKIPPED'], {
    message: '전형 상태를 선택해 주세요.',
  }),
  memo: z.string(),
})

export type RecruitmentStageFormValues = z.infer<typeof recruitmentStageSchema>
