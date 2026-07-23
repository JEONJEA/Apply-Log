import { z } from 'zod'

export const passwordSchema = z.string()
  .min(8, '비밀번호는 8자 이상이어야 합니다.')
  .max(72, '비밀번호는 72자 이하여야 합니다.')
  .regex(/[A-Za-z]/, '영문을 1자 이상 포함해 주세요.')
  .regex(/\d/, '숫자를 1자 이상 포함해 주세요.')

export const emailSchema = z.string().trim()
  .regex(/^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]+$/, '올바른 이메일 형식을 입력해 주세요.')

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  passwordConfirm: z.string(),
}).refine((values) => values.password === values.passwordConfirm, {
  path: ['passwordConfirm'],
  message: '비밀번호가 일치하지 않습니다.',
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, '비밀번호를 입력해 주세요.'),
})

export type SignupFormValues = z.infer<typeof signupSchema>
export type LoginFormValues = z.infer<typeof loginSchema>
