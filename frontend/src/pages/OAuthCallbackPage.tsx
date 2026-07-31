import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { getCurrentUser } from '../features/auth/api'
import { authKeys, useOAuthExchangeMutation } from '../features/auth/hooks'
import { tokenStorage } from '../features/auth/tokenStorage'
import { useQueryClient } from '@tanstack/react-query'

type CallbackState = 'working' | 'invalid_code' | 'completion_failed'

export function OAuthCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const exchange = useOAuthExchangeMutation()
  const started = useRef(false)
  const [state, setState] = useState<CallbackState>('working')

  useEffect(() => {
    if (started.current) return
    started.current = true

    const code = searchParams.get('code')
    const oauthError = searchParams.get('error')
    window.history.replaceState(null, '', '/oauth/callback')

    if (!code || oauthError) {
      setState('invalid_code')
      return
    }

    const completeLogin = async () => {
      try {
        await exchange.mutateAsync(code)
      } catch {
        tokenStorage.clear()
        setState('invalid_code')
        return
      }

      try {
        await queryClient.fetchQuery({
          queryKey: authKeys.currentUser,
          queryFn: getCurrentUser,
        })
        navigate('/dashboard', { replace: true })
      } catch {
        tokenStorage.clear()
        setState('completion_failed')
      }
    }

    void completeLogin()
  }, [exchange, navigate, queryClient, searchParams])

  if (state !== 'working') {
    return (
      <main className="oauth-callback-page">
        <section className="oauth-callback-card" role="alert">
          <h1>로그인을 완료하지 못했습니다.</h1>
          <p>{state === 'invalid_code'
            ? '인증 코드가 만료되었거나 이미 사용되었습니다. 소셜 로그인을 다시 시도해 주세요.'
            : '로그인 정보를 불러오지 못했습니다. 소셜 로그인을 다시 시도해 주세요.'}</p>
          <button type="button" onClick={() => navigate('/login', { replace: true })}>로그인 화면으로 돌아가기</button>
        </section>
      </main>
    )
  }

  return (
    <main className="oauth-callback-page">
      <section className="oauth-callback-card">
        <div className="callback-spinner" aria-hidden="true" />
        <h1>로그인을 완료하고 있습니다.</h1>
        <p role="status">잠시만 기다려 주세요.</p>
      </section>
    </main>
  )
}
