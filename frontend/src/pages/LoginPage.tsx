import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'

import googleLogo from '../assets/auth/google-g.png'
import naverLogo from '../assets/auth/naver-n.png'
import { beginOAuthLogin, type OAuthProvider } from '../features/auth/api'
import { useCurrentUserQuery } from '../features/auth/hooks'
import { tokenStorage } from '../features/auth/tokenStorage'

export function LoginPage() {
  const [searchParams] = useSearchParams()
  const [pendingProvider, setPendingProvider] = useState<OAuthProvider | null>(null)
  const hasSession = tokenStorage.hasSession()
  const currentUser = useCurrentUserQuery(hasSession)
  const idleTimeout = searchParams.get('reason') === 'idle_timeout'

  if (hasSession && currentUser.isSuccess) {
    return <Navigate to="/dashboard" replace />
  }

  const start = (provider: OAuthProvider) => {
    if (pendingProvider) return
    setPendingProvider(provider)
    beginOAuthLogin(provider)
  }

  return (
    <main className="social-login-page">
      <header className="login-site-header">
        <a className="login-site-brand" href="/" aria-label="ApplyLog 홈">ApplyLog</a>
      </header>
      <section className="social-login-card" aria-labelledby="login-title">
        <h1 id="login-title">지원 기록을 한곳에서 관리하세요.</h1>
        <p className="social-login-description">소셜 계정으로 안전하게 시작하고 모든 지원 과정을 놓치지 마세요.</p>
        {(idleTimeout || searchParams.get('error')) && (
          <p className="form-error" role="alert">
            {idleTimeout
              ? '30분 동안 활동이 없어 로그아웃되었습니다.'
              : '소셜 로그인에 실패했습니다. 다시 시도해 주세요.'}
          </p>
        )}
        <div className="social-login-actions">
          <button
            type="button"
            className="social-login-button naver-login-button"
            onClick={() => start('naver')}
            disabled={pendingProvider !== null}
          >
            <img src={naverLogo} alt="" />
            <span>{pendingProvider === 'naver' ? '네이버로 이동 중…' : '네이버로 계속하기'}</span>
          </button>
          <button
            type="button"
            className="social-login-button google-login-button"
            onClick={() => start('google')}
            disabled={pendingProvider !== null}
          >
            <img src={googleLogo} alt="" />
            <span>{pendingProvider === 'google' ? 'Google로 이동 중…' : 'Google로 계속하기'}</span>
          </button>
        </div>
        <p className="social-login-terms">계속하면 이용약관 및 개인정보처리방침에 동의하게 됩니다.</p>
      </section>
    </main>
  )
}
