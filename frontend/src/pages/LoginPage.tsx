import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'

import { getApiError } from '../features/auth/api'
import { useLoginMutation } from '../features/auth/hooks'
import { loginSchema, type LoginFormValues } from '../features/auth/schemas'
import { tokenStorage } from '../features/auth/tokenStorage'

export function LoginPage() {
  const navigate = useNavigate()
  const login = useLoginMutation()
  const form = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) })

  if (tokenStorage.hasSession()) return <Navigate to="/dashboard" replace />

  const submit = form.handleSubmit(async (values) => {
    try {
      await login.mutateAsync(values)
      navigate('/dashboard', { replace: true })
    } catch {
      // The mutation state renders the generic API authentication error.
    }
  })

  return (
    <section className="auth-card">
      <h1>로그인</h1>
      <form onSubmit={submit} noValidate>
        <label htmlFor="login-email">이메일</label>
        <input id="login-email" type="email" autoComplete="email" {...form.register('email')} />
        {form.formState.errors.email && <p className="field-error">{form.formState.errors.email.message}</p>}
        <label htmlFor="login-password">비밀번호</label>
        <input id="login-password" type="password" autoComplete="current-password" {...form.register('password')} />
        {form.formState.errors.password && <p className="field-error">{form.formState.errors.password.message}</p>}
        {login.isError && <p className="form-error" role="alert">{getApiError(login.error)?.message ?? '로그인에 실패했습니다.'}</p>}
        <button type="submit" disabled={login.isPending}>로그인</button>
      </form>
      <p>계정이 없나요? <Link to="/signup">회원가입</Link></p>
    </section>
  )
}
