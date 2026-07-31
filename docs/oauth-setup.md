# Google·Naver OAuth 설정과 수동 검증

## 1. 실제 인증 정보 경계

이 저장소에는 실제 Client ID나 Client Secret이 없다. `.env.example`의 빈 값은 인증 정보가 아니며, Google Cloud Console과 Naver Developers에서 사용자가 직접 Web 애플리케이션을 등록해 발급해야 한다. Client Secret은 백엔드 환경변수에만 넣고 프론트엔드 변수, Git, 로그 또는 문서에 기록하지 않는다.

자동 테스트는 외부 HTTP 호출 없이 test 전용 fixture와 저장소 대역으로 실행된다. 따라서 자동 테스트 통과는 실제 Google 또는 Naver 로그인의 성공을 뜻하지 않는다.

## 2. Callback URL

현재 로컬 포트 구성에서 공급자 콘솔에 등록할 값은 다음과 같이 정확히 고정된다.

| 공급자 | 로컬 Callback URL |
|---|---|
| Google | `http://localhost:8080/login/oauth2/code/google` |
| Naver | `http://localhost:8080/login/oauth2/code/naver` |

프론트 callback은 공급자 콘솔에 등록하는 URL이 아니다. 백엔드가 인증 성공 후 `OAUTH_FRONTEND_SUCCESS_URL`의 `http://localhost:5173/oauth/callback`으로 일회용 code만 전달한다.

운영 도메인은 현재 저장소나 환경 예시에 확정되어 있지 않으므로 구체적인 운영 hostname을 임의로 만들 수 없다. 운영 배포에서 실제로 등록할 정확한 형식은 다음과 같고, `${PUBLIC_BACKEND_ORIGIN}`을 배포된 백엔드의 외부 HTTPS origin으로 치환해야 한다.

| 공급자 | 운영 Callback URL |
|---|---|
| Google | `${PUBLIC_BACKEND_ORIGIN}/login/oauth2/code/google` |
| Naver | `${PUBLIC_BACKEND_ORIGIN}/login/oauth2/code/naver` |

예를 들어 실제 백엔드 외부 origin을 `https://api.example.com`으로 결정했다면 등록값은 각각 `https://api.example.com/login/oauth2/code/google`, `https://api.example.com/login/oauth2/code/naver`다. 이 hostname은 예시이며 현재 프로젝트의 실제 인증 정보나 확정 운영 URL이 아니다. 프록시 또는 로드 밸런서에서는 `Forwarded`/`X-Forwarded-*` 헤더를 신뢰 가능한 경계에서 설정해야 Spring의 `{baseUrl}`이 외부 HTTPS URL을 만든다.

## 3. Google Cloud Console

1. Google Cloud 프로젝트를 선택하거나 만든다.
2. Google Auth Platform에서 앱 이름, 사용자 지원 이메일, 대상 사용자 유형과 개발자 연락처를 설정한다.
3. Data Access에서 로그인에 필요한 `openid`, `profile`, `email` scope만 사용한다.
4. 테스트 상태라면 실제 로그인할 Google 계정을 Test users에 추가한다.
5. Clients에서 `Web application` OAuth 2.0 Client를 만든다.
6. Authorized redirect URIs에 로컬 또는 실제 운영 Google Callback URL을 정확히 등록한다. 이 서버 기반 흐름에는 별도의 브라우저 Google SDK를 사용하지 않으므로 Authorized JavaScript origins가 인증 callback에 사용되지 않는다.
7. 발급된 값을 `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`에 입력한다.

Google은 `openid` scope가 있으므로 Spring Security의 OIDC 처리와 ID Token 서명·issuer·audience·만료 검증을 사용한다. 사용자 고유 식별자는 이메일이 아니라 검증된 `sub`다. `email_verified=true`인 이메일만 저장하며 `name`, `picture`는 선택값이다.

## 4. Naver Developers

1. Naver Developers의 Application 등록에서 애플리케이션 이름을 입력한다.
2. 사용 API로 `네이버 로그인`을 선택하고 서비스 환경으로 `PC 웹`을 등록한다.
3. 서비스 URL에는 로컬 개발 시 `http://localhost:5173`, 운영 시 실제 프론트엔드 HTTPS origin을 입력한다.
4. Callback URL에는 위 표의 Naver Callback URL을 정확히 등록한다.
5. 제공 정보는 `회원이름`, `연락처 이메일 주소`, `프로필 이미지`만 요청한다. ApplyLog는 이 항목이 없어도 로그인할 수 있으므로 이용자 식별자 외 항목을 서비스 필수 제공으로 강제하지 않고 추가 제공/선택 동의로 설정한다.
6. 발급된 값을 `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`에 입력한다.
7. 개발 상태에서는 등록한 테스트 ID 또는 검수 정책에 맞는 계정으로 검증하고, 공개 서비스 전에는 Naver의 검수·배포 절차를 완료한다.

백엔드는 공식 `https://nid.naver.com/oauth2.0/authorize`, `https://nid.naver.com/oauth2.0/token`, `https://openapi.naver.com/v1/nid/me`를 사용한다. 프로필 응답의 `response.id`만 필수로 보고, `response.name`이 없으면 `nickname`, 둘 다 없으면 `네이버 사용자`를 표시한다. Naver Access Token과 Refresh Token은 장기 저장하지 않는다.

## 5. 환경변수와 실행

루트 `.env`에 실제 값을 입력한다.

```properties
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
NAVER_CLIENT_ID=
NAVER_CLIENT_SECRET=
OAUTH_FRONTEND_SUCCESS_URL=http://localhost:5173/oauth/callback
OAUTH_FRONTEND_FAILURE_URL=http://localhost:5173/login
OAUTH_ALLOWED_REDIRECT_ORIGIN=http://localhost:5173
OAUTH_CODE_TTL=120s
VITE_OAUTH_BASE_URL=http://localhost:8080
```

실제 값이 준비된 경우에만 OAuth 설정 프로필을 활성화한다.

```powershell
Set-Location backend
.\gradlew.bat bootRun --args='--spring.profiles.active=local,oauth'
```

`OAUTH_FRONTEND_SUCCESS_URL`과 `OAUTH_FRONTEND_FAILURE_URL`은 `OAUTH_ALLOWED_REDIRECT_ORIGIN`과 같은 origin이어야 하며, code TTL은 5분을 넘길 수 없다. 운영에서는 세 값을 실제 프론트엔드 HTTPS URL로 바꾸고 `VITE_OAUTH_BASE_URL`을 외부 백엔드 HTTPS origin으로 빌드한다.

## 6. 보안 흐름

1. Spring Security가 Authorization Request와 무작위 `state`를 HttpSession에 저장한다.
2. 운영의 Spring Session Redis가 세션을 공유해 callback이 다른 서버 인스턴스에 도착해도 검증할 수 있다.
3. 공급자 callback이 `state`와 공급자 authorization code를 검증·교환하고 프로필을 읽는다.
4. `provider + providerUserId`로 계정을 조회하거나 `User`와 `SocialAccount`를 한 트랜잭션에서 만든다.
5. 백엔드는 120초 기본 TTL의 무작위 일회용 code를 Redis에 해시 키로 저장하고 프론트 callback에 code만 보낸다.
6. 프론트가 code를 한 번 교환하면 Redis에서 원자적으로 삭제되고 ApplyLog Access Token·Refresh Token이 JSON 응답으로 발급된다.

JWT, 공급자 토큰, Client Secret은 Redirect URL에 들어가지 않는다. 로그인 실패는 `/login?error=oauth_failed`만 노출한다.

## 7. 실제 브라우저 수동 검증

2026-07-31 로컬 환경에서 사용자가 실제 Google·Naver 계정으로 공급자 인증, callback, 최초 자동 가입과 ApplyLog 로그인 성공을 확인했다. 이어서 두 공급자 모두 ApplyLog 로그아웃 후 공급자 세션을 이용한 재로그인과 기존 계정 재사용을 실제 브라우저에서 확인했으며, DB에서 `Google 1개 + Naver 1개`, 중복 `provider + providerUserId` 0개를 확인했다. 실제 이름과 이메일 수신도 대시보드에서 확인했지만 프로필 이미지 수신 여부는 별도로 검증하지 않았다. 액세스 토큰 수명을 검증 프로세스에서만 3초로 줄여 만료 후 보호 API의 자동 재발급, 새로고침 후 인증 복구, 두 경우의 Redis 리프레시 토큰 회전, 로그아웃 후 Redis 키 삭제와 보호 URL 차단도 실제 브라우저에서 확인한 뒤 서버를 정상 30분 설정으로 복구했다. 인증 정보는 루트의 Git 제외 `.env`에만 있으며 저장소·문서·로그에는 기록하지 않는다. 운영 HTTPS callback, 공급자 자체 로그아웃, 공급자 동의 취소와 선택 프로필 거부는 별도의 운영 준비 검증으로 남아 있다.

Google과 Naver 각각 다음 절차를 수행한다.

1. 브라우저 개발자 도구의 Network 기록 보존을 켜고 `/login`에서 공급자 버튼을 선택한다.
2. 공급자 동의 후 backend callback과 `http://localhost:5173/oauth/callback?code=...`을 거쳐 `/dashboard`로 이동하는지 확인한다.
3. 주소창과 Redirect 요청에 ApplyLog JWT, 공급자 Access Token 또는 ID Token이 없는지 확인한다.
4. Header에서 이름과 선택적으로 이메일·프로필 이미지가 표시되는지 확인한다. 누락 프로필은 기본 이름·아바타로 처리되어야 한다.
5. 로그아웃 후 보호 URL 직접 접근이 `/login`으로 이동하는지 확인한다.
6. 같은 공급자로 재로그인해 새 `User`가 아니라 기존 `provider + providerUserId` 계정을 사용하는지 DB에서 확인한다.
7. callback의 일회용 code를 복사해 교환 API에 다시 보내면 `401 INVALID_TOKEN`인지 확인한다.
8. 공급자에서 동의를 취소해 `/login?error=oauth_failed`와 일반 오류 문구가 표시되는지 확인한다.
9. 가능한 테스트 계정에서 Naver 이메일·이름·이미지 제공을 거부해도 로그인이 성공하고 fallback이 표시되는지 확인한다.
10. 동일 이메일을 반환하는 Google과 Naver 테스트 계정이 있으면 서로 다른 `User`와 `SocialAccount`로 생성되는지 확인한다.
11. 액세스 토큰 만료 또는 테스트용 짧은 만료 설정에서 재발급 후 원 요청 1회 재시도, 새로고침 인증 유지와 로그아웃 후 재발급 거부를 확인한다.

## 8. 브랜드 자산

`frontend/src/assets/auth/google-g.png`는 Google Identity의 공식 G 로고 URL에서, `frontend/src/assets/auth/naver-n.png`는 Naver Developers가 배포한 한국어 로그인 버튼 패키지에서 가져왔다. 버튼은 Google의 흰 배경·지정 로고와 Naver의 지정 녹색 `#03A94D`를 유지한다. 자산은 각 공급자의 로그인 버튼 브랜드 가이드 범위에서만 사용하며, 로고 비율·색상을 바꾸거나 ApplyLog 자체 브랜드로 재사용하지 않는다.
