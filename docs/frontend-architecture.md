# ApplyLog 프론트엔드 아키텍처

## 1. 목표

React·TypeScript 프론트엔드를 도메인 기능 중심으로 구성하되, 초기 MVP에 불필요한 추상화와 전역 상태 도구를 추가하지 않는다. 백엔드와 코드를 직접 공유하지 않고 `docs/api-spec.md`를 유일한 연동 계약으로 사용한다.

## 2. 기본 디렉터리 구조

```text
frontend/src/
├─ app/
│  ├─ router/
│  ├─ providers/
│  └─ config/
├─ pages/
├─ features/
│  ├─ auth/
│  ├─ companies/
│  ├─ job-postings/
│  ├─ applications/
│  ├─ recruitment-stages/
│  ├─ cover-letters/
│  ├─ files/
│  └─ dashboard/
├─ components/
├─ api/
├─ hooks/
├─ types/
├─ utils/
└─ styles/
```

## 3. 디렉터리 책임

### `app/`

애플리케이션 조립과 전역 기반 설정만 담당한다.

- `router/`: React Router 라우트 정의, 보호 라우트, 오류 경계와 레이아웃 연결
- `providers/`: QueryClient, 인증 컨텍스트처럼 앱 최상위 Provider 조합
- `config/`: API Base URL 등 검증된 환경 변수와 런타임 설정

도메인 API 호출이나 화면별 비즈니스 로직은 두지 않는다.

### `pages/`

라우팅되는 화면을 구성한다. 페이지는 라우트 파라미터를 읽고 기능 컴포넌트를 조합하며 페이지 수준 레이아웃과 제목을 담당한다. Axios 직접 호출, 복잡한 데이터 변환, 대형 폼 스키마는 두지 않는다.

예상 페이지:

- `LoginPage`, `SignupPage`, `DashboardPage`
- `ApplicationListPage`, `ApplicationCreatePage`, `ApplicationDetailPage`
- `CompanyListPage`, `CompanyDetailPage`
- `JobPostingDetailPage`

### `features/`

도메인별 UI, API 함수·TanStack Query 훅, 폼 스키마, 해당 기능 전용 타입과 매핑을 관리한다. 각 기능은 필요에 따라 다음 하위 구조를 사용할 수 있지만 빈 디렉터리를 미리 만들지 않는다.

```text
features/applications/
├─ api/
├─ components/
├─ hooks/
├─ schemas/
├─ types/
└─ utils/
```

- `auth/`: 로그인, 회원가입, 토큰 재발급·로그아웃과 인증 UI
- `companies/`: 기업 목록·상세·폼
- `job-postings/`: 채용공고 원문·일정·폼과 `JobPostingAttachment`
- `applications/`: 지원 목록·필터·등록·상세 기본 정보와 전체 상태
- `recruitment-stages/`: 전형 목록·타임라인·폼과 단계 상태
- `cover-letters/`: 문항·현재 답변·글자 수·제출 상태
- `files/`: `SubmissionFile` 업로드·목록·다운로드·삭제
- `dashboard/`: 통계 카드, 기간·상태 현황, 마감 공고와 예정 전형

`JobPostingAttachment`는 추후 파일 모듈 작업에서 `job-postings`에, `SubmissionFile`은 `files`에 둬 목적을 구분한다. 현재 `job-postings` 기능에는 공고 메타데이터와 원문 폼만 포함한다.

### `components/`

특정 도메인에 종속되지 않는 공통 UI만 관리한다. 버튼, 입력 필드, 확인 대화상자, 페이지네이션, 로딩·빈 데이터·오류 표시 등이 후보이다. 한 기능에서만 쓰는 컴포넌트를 성급히 공통화하지 않는다.

### `api/`

- 공통 Axios 인스턴스
- Base URL과 공통 헤더 설정
- 인증 만료와 토큰 재발급 조정
- 백엔드 오류 응답을 프론트엔드 공통 오류 타입으로 변환
- 파일 다운로드의 공통 응답 처리

도메인별 엔드포인트 함수는 해당 `features/*/api`에 둔다.

### `hooks/`

두 개 이상의 기능에서 사용하는 범용 훅만 둔다. 특정 도메인 훅은 해당 `features` 안에 둔다.

### `types/`

여러 기능에서 공유하는 API 타입과 공통 페이지·오류 타입만 둔다. 특정 기능에서만 사용하는 요청·응답 타입은 해당 `features` 내부에 둔다. 백엔드 Entity 전체 모양을 복제하는 타입은 만들지 않는다.

### `utils/`

날짜 표시, 파일 크기 표시처럼 도메인에 종속되지 않는 순수 유틸리티를 둔다. 서버 규칙을 프론트엔드에서 임의로 재구현하지 않는다.

### `styles/`

전역 리셋, 색상·간격 같은 소규모 CSS 변수와 공통 레이아웃 스타일을 둔다. 기능별 스타일은 해당 기능 가까이에 CSS Module로 둘 수 있다.

## 4. 라우팅 초안

| 경로 | 페이지 | 인증 | 설명 |
|---|---|---:|---|
| `/login` | LoginPage | X | 로그인 |
| `/signup` | SignupPage | X | 회원가입 |
| `/dashboard` | DashboardPage | O | 지원 현황과 일정 |
| `/applications` | ApplicationListPage | O | 지원 목록과 필터 |
| `/applications/new` | ApplicationCreatePage | O | 새 지원 등록 |
| `/applications/:applicationId` | ApplicationDetailPage | O | 지원 상세 탭·영역 |
| `/companies` | CompanyListPage | O | 기업 목록과 등록 |
| `/companies/:companyId` | CompanyDetailPage | O | 기업 상세와 공고 목록 |
| `/job-postings/:jobPostingId` | JobPostingDetailPage | O | 공고 원문과 첨부파일 |

지원 상세의 전형, 자기소개서, 제출 파일은 기본적으로 같은 상세 페이지의 탭 또는 섹션으로 구성한다. 탭 상태는 필요하면 `?tab=stages`, `?tab=cover-letter`, `?tab=files`처럼 Query Parameter로 표현해 새로고침과 공유를 지원한다.

알 수 없는 경로는 Not Found 화면으로, 보호 경로의 미인증 사용자는 `/login`으로 이동시킨다. 현재 인증 MVP는 로그인 성공 후 `/dashboard`로 이동하며, 원래 보호 경로 복귀는 보호 화면이 늘어나는 단계에서 안전한 내부 경로만 허용하는 방식으로 추가한다.

## 5. 데이터와 상태 관리

### 서버 상태

- TanStack Query를 사용한다.
- Query Key는 기능별 팩토리로 일관되게 정의한다.
- 목록 필터와 페이지는 Query Key에 포함한다.
- 생성·수정·삭제 성공 후 영향받는 Query만 무효화한다.
- API 응답을 별도 전역 상태에 복제하지 않는다.

### 폼 상태

- React Hook Form을 사용한다.
- Zod 스키마로 클라이언트 검증을 정의한다.
- 서버 `fieldErrors`를 React Hook Form 필드 오류로 연결한다.
- 서버가 최종 검증 기준이며 프론트 검증은 사용자 피드백을 빠르게 하기 위한 1차 검증이다.

### 로컬 UI 상태

탭, 대화상자, 임시 선택값은 컴포넌트 로컬 상태로 관리한다. 서로 먼 여러 화면이 공유해야 하는 클라이언트 상태가 실제로 생기기 전에는 Redux, Zustand 같은 전역 상태 도구를 도입하지 않는다.

## 6. API 계층

- 모든 요청은 공통 Axios 인스턴스를 거친다.
- API Base URL은 Vite 환경 변수에서 읽고 시작 시 누락을 검증한다.
- 요청·응답 타입은 API 계약의 화면 공개 필드만 표현한다.
- `storageKey`, `passwordHash`, 내부 감사 정보 등 화면에 필요 없는 서버 필드는 타입에 포함하지 않는다.
- 날짜는 네트워크 계층에서 문자열로 유지하고 표시·입력 경계에서 명시적으로 변환한다.
- Enum은 문자열 리터럴 Union 또는 이에 준하는 명시적 타입으로 표현한다.
- 상세 DTO와 목록 항목 DTO를 같은 타입으로 억지로 통합하지 않는다.

공통 API 오류 타입 예시 개념:

```text
ApiError
├─ status
├─ code
├─ message
├─ path
└─ fieldErrors[]
   ├─ field
   └─ reason
```

## 7. 인증 경계

- 현재 사용자는 TanStack Query로 조회하고 로그인·회원가입·로그아웃은 Mutation으로 처리한다. 페이지는 인증 API를 직접 호출하지 않는다.
- 보호 라우트는 로컬 토큰 존재 여부와 현재 사용자 조회가 확인되는 동안 보호 화면을 렌더링하지 않는다.
- 액세스 토큰은 공통 토큰 모듈의 메모리, 리프레시 토큰은 같은 모듈을 통해 현재 탭의 `sessionStorage`에 임시 저장한다.
- `sessionStorage`는 XSS에 의해 읽힐 수 있으므로 최종 보안 정책이 아니며, 토큰 모듈과 API 계약을 HttpOnly Secure Cookie 방식으로 교체할 수 있도록 저장소 접근을 컴포넌트에서 분리한다.
- Axios 응답 처리에서 `401`을 감지하더라도 무한 재시도를 막고 원 요청당 최대 한 번만 재발급한다.
- 여러 요청이 동시에 `401`을 받으면 하나의 재발급 Promise를 공유한다.
- 재발급 실패 시 캐시의 사용자 전용 데이터를 제거하고 로그인으로 이동한다.
- 로그아웃과 인증 만료는 같은 정리 경로를 재사용한다.

## 8. 화면 구성 원칙

- 페이지는 기능 컴포넌트를 조합한다.
- 기능 컴포넌트는 도메인 동작과 해당 Query·Mutation을 연결한다.
- 공통 컴포넌트는 도메인 타입을 알지 않는다.
- 삭제와 중요한 상태 변경은 공통 확인 대화상자를 사용하되 문구와 영향은 기능에서 전달한다.
- 사용자 입력 채용공고 원문과 자기소개서 내용은 일반 텍스트로 렌더링한다. HTML 지원이 필요해질 때 별도 정제 정책을 설계한다.

## 9. 테스트 전략

- Vitest와 React Testing Library를 사용한다.
- 스키마와 순수 매핑 함수는 단위 테스트를 작성한다.
- 폼은 입력, 클라이언트 검증, 서버 필드 오류 연결, 성공 동작을 테스트한다.
- 목록은 로딩, 빈 데이터, 오류, 필터·페이지 변경을 테스트한다.
- 보호 라우트, 인증 만료, 중요 작업 확인을 통합 수준으로 테스트한다.
- API를 실제 구현 세부사항으로 모킹하기보다 네트워크 경계에서 계약 형태로 대체한다.
- 구현 세부 클래스나 내부 상태가 아니라 사용자가 보는 결과와 동작을 검증한다.

## 10. 초기 단계에서 도입하지 않는 것

- Tailwind CSS
- 대규모 UI 컴포넌트 라이브러리
- 근거 없는 전역 상태 관리 도구
- 백엔드와 프론트엔드 간 생성 코드 또는 타입 직접 공유
- MVP에 필요하지 않은 디자인 시스템과 복잡한 마이크로 프론트엔드 구조
