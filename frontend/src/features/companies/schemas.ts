import { z } from 'zod'

export const companySchema = z.object({
  name: z.string().trim().min(1, '기업명을 입력해 주세요.').max(200, '기업명은 200자 이하여야 합니다.'),
  memo: z.string().max(2000, '메모는 2000자 이하여야 합니다.'),
})
export type CompanyFormValues = z.infer<typeof companySchema>
