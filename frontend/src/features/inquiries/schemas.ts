import { z } from 'zod'

export const inquirySchema = z.object({
  title: z.string().trim().min(1, '문의 제목을 입력해 주세요.').max(100, '문의 제목은 100자 이하여야 합니다.'),
  content: z.string().min(1, '문의 내용을 입력해 주세요.').refine((value) => value.trim().length > 0, '문의 내용을 입력해 주세요.').max(5000, '문의 내용은 5000자 이하여야 합니다.'),
})

export const inquiryMessageSchema = z.object({
  content: z.string().min(1, '메시지를 입력해 주세요.').refine((value) => value.trim().length > 0, '메시지를 입력해 주세요.').max(5000, '메시지는 5000자 이하여야 합니다.'),
})

export type InquiryFormValues = z.infer<typeof inquirySchema>
export type InquiryMessageFormValues = z.infer<typeof inquiryMessageSchema>
