import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'

import { getApiError } from '../features/auth/api'
import { useSignupMutation } from '../features/auth/hooks'
import { signupSchema, type SignupFormValues } from '../features/auth/schemas'

export function SignupPage() {
  const navigate = useNavigate()
  const signup = useSignupMutation()
  const form = useForm<SignupFormValues>({ resolver: zodResolver(signupSchema) })
  const password = form.watch('password') ?? ''
  const passwordRules = [
    { label: '8자 이상', met: password.length >= 8 },
    { label: '72자 이하', met: password.length <= 72 },
    { label: '영문 1자 이상 포함', met: /[A-Za-z]/.test(password) },
    { label: '숫자 1자 이상 포함', met: /\d/.test(password) },
  ]
  const signupApiError = getApiError(signup.error)
  const showGeneralError = signup.isError
    && signupApiError?.code !== 'DUPLICATE_EMAIL'
    && !signupApiError?.fieldErrors?.length

  const submit = form.handleSubmit(async ({ email, password }) => {
    try {
      await signup.mutateAsync({ email, password })
      navigate('/login', { replace: true })
    } catch (error) {
      const apiError = getApiError(error)
      apiError?.fieldErrors?.forEach(({ field, reason }) => {
        if (field === 'email' || field === 'password') form.setError(field, { message: reason })
      })
      if (apiError?.code === 'DUPLICATE_EMAIL') form.setError('email', { message: apiError.message })
    }
  })

  return (
    <section className="auth-card">
      <h1>회원가입</h1>
      <form onSubmit={submit} noValidate>
        <label htmlFor="signup-email">이메일</label>
        <input id="signup-email" type="email" autoComplete="email" {...form.register('email')} />
        {form.formState.errors.email && <p className="field-error">{form.formState.errors.email.message}</p>}
        <label htmlFor="signup-password">비밀번호</label>
        <input id="signup-password" type="password" autoComplete="new-password" {...form.register('password')} />
        <ul className="password-requirements" aria-label="비밀번호 조건">
          {passwordRules.map((rule) => <li key={rule.label} className={rule.met ? 'requirement-met' : 'requirement-unmet'}>
            <span aria-hidden="true">{rule.met ? '✓' : '○'}</span> {rule.label} — {rule.met ? '충족' : '미충족'}
          </li>)}
        </ul>
        {form.formState.errors.password && <p className="field-error">{form.formState.errors.password.message}</p>}
        <label htmlFor="signup-password-confirm">비밀번호 확인</label>
        <input id="signup-password-confirm" type="password" autoComplete="new-password" {...form.register('passwordConfirm')} />
        {form.formState.errors.passwordConfirm && <p className="field-error">{form.formState.errors.passwordConfirm.message}</p>}
        {showGeneralError && <p className="form-error" role="alert">{signupApiError?.message ?? '회원가입에 실패했습니다.'}</p>}
        <button type="submit" disabled={signup.isPending}>회원가입</button>
      </form>
      <p>이미 계정이 있나요? <Link to="/login">로그인</Link></p>
    </section>
  )
}
