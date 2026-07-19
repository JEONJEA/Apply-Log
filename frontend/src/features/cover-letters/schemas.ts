import { z } from 'zod'
import { codePointCount } from './utils'

export const QUESTION_MAX_LENGTH = 5_000
export const ANSWER_MAX_LENGTH = 20_000

export const coverLetterQuestionSchema = z.object({
  content: z.string()
    .refine((value) => value.trim().length > 0, '자기소개서 문항을 입력해 주세요.')
    .refine((value) => codePointCount(value.trim()) <= QUESTION_MAX_LENGTH,
      '자기소개서 문항은 최대 5,000자까지 작성할 수 있습니다.'),
  sequence: z.string()
    .regex(/^\d+$/, '문항 순서는 1 이상의 정수로 입력해 주세요.')
    .refine((value) => Number(value) >= 1, '문항 순서는 1 이상이어야 합니다.'),
  characterLimit: z.string().refine((value) => {
    if (value === '') return true
    if (!/^\d+$/.test(value)) return false
    const number = Number(value)
    return number >= 1 && number <= ANSWER_MAX_LENGTH
  }, '답변 글자 수 제한은 1자 이상 20,000자 이하여야 합니다.'),
})

export type CoverLetterQuestionFormValues = z.infer<typeof coverLetterQuestionSchema>

export function createCoverLetterAnswerSchema(characterLimit: number | null) {
  const effectiveLimit = characterLimit ?? ANSWER_MAX_LENGTH
  return z.object({
    content: z.string()
      .min(1, '자기소개서 답변을 입력해 주세요.')
      .refine((value) => codePointCount(value) <= effectiveLimit,
        `답변은 최대 ${effectiveLimit.toLocaleString('ko-KR')}자까지 작성할 수 있습니다.`),
    status: z.enum(['DRAFT', 'SUBMITTED'], { message: '답변 상태를 선택해 주세요.' }),
  })
}

export type CoverLetterAnswerFormValues = {
  content: string
  status: 'DRAFT' | 'SUBMITTED'
}
