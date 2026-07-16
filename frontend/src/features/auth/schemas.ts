import { z } from 'zod'

export const passwordSchema = z.string()
  .min(8, '비밀번호는 8자 이상이어야 합니다.')
  .max(72, '비밀번호는 72자 이하여야 합니다.')
  .regex(/[A-Za-z]/, '비밀번호는 영문을 포함해야 합니다.')
  .regex(/\d/, '비밀번호는 숫자를 포함해야 합니다.')

export const signupSchema = z.object({
  email: z.string().trim().email('올바른 이메일을 입력해 주세요.'),
  password: passwordSchema,
  passwordConfirm: z.string(),
}).refine((values) => values.password === values.passwordConfirm, {
  path: ['passwordConfirm'],
  message: '비밀번호가 일치하지 않습니다.',
})

export const loginSchema = z.object({
  email: z.string().trim().email('올바른 이메일을 입력해 주세요.'),
  password: z.string().min(1, '비밀번호를 입력해 주세요.'),
})

export type SignupFormValues = z.infer<typeof signupSchema>
export type LoginFormValues = z.infer<typeof loginSchema>
