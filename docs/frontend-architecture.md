# ApplyLog 프론트엔드 아키텍처

## 1. 목표

React·TypeScript 프론트엔드를 도메인 기능 중심으로 구성하되, 초기 MVP에 불필요한 추상화와 전역 상태 도구를 추가하지 않는다. 백엔드와 코드를 직접 공유하지 않고 `docs/api-spec.md`를 유일한 연동 계약으로 사용한다.

## 2. 기본 디렉터리 구조

```text
frontend/src/
├─ app/
│  ├─ layout/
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
│  ├─ submission-files/
│  ├─ job-posting-attachments/
│  ├─ dashboard/
│  └─ inquiries/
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
- `layout/`: 인증된 화면이 공유하는 상단 내비게이션과 콘텐츠 레이아웃
- `providers/`: QueryClient, 인증 컨텍스트처럼 앱 최상위 Provider 조합
- `config/`: API Base URL 등 검증된 환경 변수와 런타임 설정

도메인 API 호출이나 화면별 비즈니스 로직은 두지 않는다.

### `pages/`

라우팅되는 화면을 구성한다. 페이지는 라우트 파라미터를 읽고 기능 컴포넌트를 조합하며 페이지 수준 레이아웃과 제목을 담당한다. Axios 직접 호출, 복잡한 데이터 변환, 대형 폼 스키마는 두지 않는다.

예상 페이지:

- `LoginPage`, `OAuthCallbackPage`, `DashboardPage`
- `ApplicationsPage`, `ApplicationCreatePage`, `ApplicationDetailPage`
- `CompanyListPage`, `CompanyDetailPage`
- `JobPostingDetailPage`

### `features/`

도메인별 UI, API 함수·TanStack Query 훅, 폼 스키마, 해당 기능 전용 타입과 매핑을 관리한다. 각 기능은 필요에 따라 다음 하위 구조를 사용할 수 있지만 빈 디렉터리를 미리 만들지 않는다.

```text
features/applications/
├─ api.ts
├─ api.test.ts
├─ components/ApplicationForm.tsx
├─ hooks.ts
├─ labels.ts
├─ schemas.ts
└─ types.ts
```

- `auth/`: OAuth code 교환, 현재 사용자, 토큰 재발급·로그아웃과 인증 UI
- `companies/`: 기업 목록·상세·폼
- `job-postings/`: 채용공고 원본 텍스트·일정·폼
- `job-posting-attachments/`: `JobPostingAttachment` 업로드·목록·다운로드·수정·삭제
- `applications/`: 지원 목록·필터·등록·상세 기본 정보와 전체 상태
- `recruitment-stages/`: 전형 목록·타임라인·폼과 단계 상태
- `cover-letters/`: 문항·현재 답변·글자 수·제출 상태
- `submission-files/`: `SubmissionFile` 업로드·목록·다운로드·수정·삭제
- `dashboard/`: 통계 카드, 기간·상태 현황, 마감 공고와 예정 전형
- `inquiries/`: 사용자 문의, 관리자 문의 목록·상세, 대화 메시지와 polling

두 파일 도메인은 `job-posting-attachments/`와 `submission-files/`로 분리한다. 공통 파일 크기 표시와 `Content-Disposition` Blob 저장은 `utils/files.ts`, 공통 React Hook Form·Zod 업로드 폼은 `components/FileUploadForm.tsx`에 둔다. 내부 저장 키나 서버 경로는 프론트 타입에 포함하지 않는다.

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
| `/login` | LoginPage | X | Google·Naver 소셜 로그인 |
| `/oauth/callback` | OAuthCallbackPage | X | 일회용 OAuth code 교환 |
| `/dashboard` | DashboardPage | O | 지원 요약, 상태 현황, 마감 공고와 최근 지원 |
| `/applications` | ApplicationsPage | O | 지원 목록, URL 복합 필터와 페이지네이션 |
| `/applications/new` | ApplicationCreatePage | O | 기업·공고 선택/생성, 채용공고 원본과 후속 자원을 한 페이지에서 관리하는 통합 등록 |
| `/applications/:applicationId` | ApplicationDetailPage | O | 채용공고 원본·지원 기본 정보·전형·자기소개서·제출 파일, 연결 자원, 수정·삭제 |
| `/companies` | CompaniesPage | O | 기업 목록과 등록 |
| `/companies/:companyId` | CompanyDetailPage | O | 기업 상세와 공고 목록 |
| `/job-postings/:jobPostingId` | JobPostingDetailPage | O | 채용공고 원본 텍스트와 원본 파일 |
| `/trash` | TrashPage | O | 기업 삭제 그룹 목록과 전체 복구 |
| `/inquiries/new` | InquiryCreatePage | O | 문의 작성 |
| `/inquiries` | InquiriesPage | O | 사용자 문의 내역 |
| `/inquiries/:inquiryId` | InquiryDetailPage | O | 문의 대화 상세 |
| `/admin/inquiries` | AdminInquiriesPage | `ADMIN` | 전체 문의 목록 |
| `/admin/inquiries/:inquiryId` | AdminInquiryDetailPage | `ADMIN` | 관리자 문의 대화 상세 |

지원 상세는 `ApplicationDetailPage`와 `features/application-workspace/hooks/useApplicationEditor.ts`를 조합한다. 훅은 지원·채용공고·전형·자기소개서·제출 파일·채용공고 원본 파일의 서버 값을 하나의 편집 초안으로 복사하고 서버 ID, 임시 ID, 삭제 예정 상태와 항목별 저장 기준선을 관리한다. `JobPostingSourceSection`은 `originalContent` 입력/표시와 `JobPostingAttachmentsSection`을 한 카드로 조합한다. 파일 섹션은 조회 모드에서 Query·다운로드·서버 Blob 미리보기를 사용하고, 수정 모드에서는 훅이 전달한 초안만 변경해 자체 Mutation을 실행하지 않는다. 전체 저장은 채용공고 기본 정보 → 원본 텍스트 → 원본 파일 → 지원 → 전형 → 자기소개서 → 제출 파일 순으로 기존 API를 호출한다. 신규 문항이나 파일 생성 성공 뒤 후속 항목이 실패하면 실제 서버 ID와 기준선을 남겨 재시도에서 중복 생성·업로드하지 않는다. 성공한 부분은 기준선을 갱신하고 실패한 `File`과 입력값은 보존한다. 성공 시 관련 Query를 무효화하고 최종 성공 메시지 하나만 표시한다.

`features/job-posting-attachments/useJobPostingAttachmentDraft.ts`는 세 채용공고 원본 편집 화면이 공유하는 파일 초안 경계다. 기존 서버 파일과 신규 `File`, 임시 키, 서버 ID, 삭제 예정, 파일별 오류, 메타데이터 기준선과 Object URL을 관리하고 `기존 메타데이터 PATCH → 신규 POST → 삭제 DELETE`를 수행한다. 성공 항목은 즉시 새 기준선으로 바꾸고 실패 항목만 dirty 상태로 남긴다. `useApplicationEditor`도 이 훅을 조합하며, 단독 공고 생성은 `useJobPostingCreateFlow`가 공고 생성·재시도 ID를 유지한 채 같은 훅을 호출한다.

파일 목록 Query Key에는 부모 ID를 포함한다. 업로드·수정·삭제 성공 시 해당 부모 파일 목록만 무효화한다. 다운로드는 공통 인증 Axios에서 `responseType: 'blob'`으로 받고 응답 `Content-Disposition` 파일명을 우선하며, Object URL은 클릭 직후 해제한다. 전체 수정에서 선택하거나 붙여넣은 신규 이미지·PDF는 훅이 소유한 로컬 Object URL로 미리보고, 항목 제거·취소·업로드 성공·unmount·초안 초기화 시 Set에서 한 번만 제거하고 `URL.revokeObjectURL`을 호출한다.

`features/cover-letters/`는 API 타입과 호출, `applicationId`를 포함한 Query Key·Mutation, Zod 스키마, 상태 라벨, Unicode 코드 포인트 유틸리티, 문항·답변 폼과 섹션을 소유한다. 모든 성공 Mutation은 해당 지원의 문항 목록 Query를 무효화한다. 답변 서버 상태를 페이지 컴포넌트나 별도 전역 상태에 복제하지 않는다.

알 수 없는 경로는 Not Found 화면으로, 보호 경로의 미인증 사용자는 `/login`으로 이동시킨다. OAuth callback 성공 후 `/dashboard`로 이동한다.

인증 확인은 `ProtectedRoute`가 담당하고, 확인된 하위 라우트는 `ProtectedLayout`에서 공통 내비게이션과 콘텐츠 영역을 공유한다. 로그인과 OAuth callback은 이 레이아웃 밖에 둔다. 보호 내비게이션의 홈과 ApplyLog는 `/dashboard`, 지원 현황은 `/applications`, 문의 내역은 `/inquiries`, 휴지통은 `/trash`로 이동한다. 지원 현황의 `groupBy=COMPANY`는 별도 메뉴가 아닌 기업별 그룹 보기 상태다. `문의하기`는 상단 우측 액션 영역에서 `새 지원 기록` 바로 왼쪽에 배치한다. 기업 관리·채용공고 하위 경로는 공통 메뉴에 노출하지 않고 직접 접근 흐름에서 사용한다.

지원 목록 필터와 페이지는 URL Query Parameter를 단일 기준으로 사용한다. `status`와 `employmentType`은 반복 파라미터로 직렬화하며 새 검색은 `page=0`으로 초기화한다. 등록 화면은 기업 선택 이후에만 해당 기업의 채용공고 Query 컴포넌트를 마운트하고 기업 변경 시 공고 선택을 폐기한다.

지원 목록의 `groupBy`는 URL의 보조 UI 상태이며 현재 페이지 조회 결과를 프론트엔드에서 묶는다. 기업별 보기와 연도·반기 기본 보기의 반기 내부에서는 기업 그룹을 전용 접이식 박스 컨테이너로 렌더링하고 내부에 해당 기업의 compact 지원 행을 배치한다. 목록 상태 변경은 기존 Application PATCH mutation을 사용하고 목록·대시보드 Query를 무효화한다. 상세 진입은 최대 5개의 최근 본 기록을 `applylog:recent-applications:{userId}` localStorage 키에 ID와 조회 시각만 저장한다. 대시보드는 각 ID를 상세 API로 재조회해 소유권이 확인된 응답의 표시 정보만 렌더링하고 실패 항목과 이전 공용 키를 제거한다. 홈의 최근 본 기록은 응답에서 확인한 기업명으로 그룹화하고 기업명별 접이식 목록으로 직무 링크를 표시한다. 모든 접이식 UI는 `usePersistentDisclosure`와 `applylog:ui:disclosure:*` sessionStorage 키를 사용해 페이지 이동 후 상태를 복원한다.

`features/trash`는 휴지통 API 타입·Query Key·목록/복구 Mutation을 소유하고 `TrashPage`가 이를 렌더링한다. 기업 삭제 성공 시 기업·공고·지원·대시보드·휴지통 Query를 무효화하고 기업 상세 캐시를 제거한 뒤 최근 본 ID를 상세 API로 재검증해 삭제된 지원을 localStorage에서 제거한다. 복구 성공 시 최근 본 기록은 되살리지 않고 동일 서버 Query만 갱신한다. `CompanyTrashDialog`는 모달 열린 동안 영향도를 조회하며 요청 중 닫기와 중복 제출을 막는다.

대시보드는 `features/dashboard`의 타입, API, Query 훅과 섹션 컴포넌트를 조합한다. `GET /dashboard`를 한 번 호출하며 Application, JobPosting, RecruitmentStage 생성·수정·삭제 성공 후 `dashboardKeys.all`만 명시적으로 무효화한다. 상태 라벨은 `features/applications/labels`, 전형 라벨은 `features/recruitment-stages/labels`를 재사용한다.

통합 지원 화면은 `features/application-workspace`의 접기·펼치기 UI와 기존 기업·공고·지원·전형·자기소개서·파일 API를 조합한다. 공고 URL 다음에 `채용공고 원본` 섹션을 두고 원본 텍스트, 이미지·PDF 선택, 설명, Ctrl+V와 로컬 미리보기를 함께 제공한다. ID가 필요한 원본 파일과 다른 하위 데이터는 컴포넌트 로컬 상태에 대기시키며 기업 → 채용공고(원본 텍스트 포함) → 지원 → 원본 파일과 입력된 하위 항목만 순차 전송한다. Blob 미리보기 URL은 항목 제거 또는 unmount 시 해제한다.

기업 상세의 채용공고 단독 생성과 채용공고 상세 수정도 같은 `JobPostingSourceSection`, `JobPostingAttachmentsSection`, `useJobPostingAttachmentDraft`를 사용한다. 단독 생성은 공고 ID가 생기기 전까지 파일을 로컬에 보관하고 생성 성공 후 업로드한다. 수정은 첨부 Query 응답으로 초안을 초기화하고 저장 성공 후 공고 상세·첨부 목록을 재조회하며, 취소 시 초안과 로컬 Object URL을 폐기한다.

## 5. 데이터와 상태 관리

### 서버 상태

- TanStack Query를 사용한다.
- Query Key는 기능별 팩토리로 일관되게 정의한다.
- 목록 필터와 페이지는 Query Key에 포함한다.
- 생성·수정·삭제 성공 후 영향받는 Query만 무효화한다.
- API 응답을 별도 전역 상태에 복제하지 않는다.
- 전형 Query Key는 `applicationId`를 포함하며 지원 상세 Query와 전형 목록 Query를 분리한다.

### 폼 상태

- React Hook Form을 사용한다.
- Zod 스키마로 클라이언트 검증을 정의한다.
- 서버 `fieldErrors`를 React Hook Form 필드 오류로 연결한다.
- 서버가 최종 검증 기준이며 프론트 검증은 사용자 피드백을 빠르게 하기 위한 1차 검증이다.

### 로컬 UI 상태

탭, 대화상자, 임시 선택값은 컴포넌트 로컬 상태로 관리한다. 서로 먼 여러 화면이 공유해야 하는 클라이언트 상태가 실제로 생기기 전에는 Redux, Zustand 같은 전역 상태 도구를 도입하지 않는다.

새로고침·뒤로 가기에서 복원해야 하는 목록 검색과 페이지는 URL Query Parameter를 기준 상태로 사용한다. 현재 기업 목록은 `name`, `page`를 Query Key와 화면 입력에 동기화하며, 전체 첫 페이지는 불필요한 Query Parameter 없이 `/companies`로 표현한다.

## 6. API 계층

- 모든 요청은 공통 Axios 인스턴스를 거친다.
- API Base URL은 Vite 환경 변수에서 읽고 시작 시 누락을 검증한다.
- 요청·응답 타입은 API 계약의 화면 공개 필드만 표현한다.
- `storageKey`, `providerUserId`, 공급자 토큰과 내부 감사 정보 등 화면에 필요 없는 서버 필드는 타입에 포함하지 않는다.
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

- 현재 사용자는 TanStack Query로 조회하고 OAuth code 교환과 로그아웃은 Mutation으로 처리한다.
- `LoginPage`는 공급자 진입 URL로 브라우저를 이동하고 `OAuthCallbackPage`는 code를 URL에서 즉시 제거한 뒤 한 번만 교환한다.
- 보호 라우트는 로컬 토큰 존재 여부와 현재 사용자 조회가 확인되는 동안 보호 화면을 렌더링하지 않는다.
- 액세스 토큰은 공통 토큰 모듈의 메모리, 리프레시 토큰은 같은 모듈을 통해 현재 탭의 `sessionStorage`에 임시 저장한다.
- `sessionStorage`는 XSS에 의해 읽힐 수 있으므로 최종 보안 정책이 아니며, 토큰 모듈과 API 계약을 HttpOnly Secure Cookie 방식으로 교체할 수 있도록 저장소 접근을 컴포넌트에서 분리한다.
- Axios 응답 처리에서 `401`을 감지하더라도 무한 재시도를 막고 원 요청당 최대 한 번만 재발급한다.
- 여러 요청이 동시에 `401`을 받으면 하나의 재발급 Promise를 공유한다.
- 재발급 실패 시 캐시의 사용자 전용 데이터를 제거하고 로그인으로 이동한다.
- 로그아웃과 인증 만료는 같은 정리 경로를 재사용한다.
- `ProtectedLayout`은 `IdleSessionManager`를 마운트해 사용자 활동을 감지하고, 1분 전 경고·활동 갱신·유휴 만료 이동을 처리한다. 서버의 `SESSION_EXPIRED` 응답도 같은 정리 경로를 사용한다.
- 유휴 마지막 활동 시각은 현재 탭의 `sessionStorage`에만 보관하고, 서버 Redis TTL을 최종 만료 기준으로 사용한다.

## 8. 화면 구성 원칙

- 페이지는 기능 컴포넌트를 조합한다.
- 기능 컴포넌트는 도메인 동작과 해당 Query·Mutation을 연결한다.
- 공통 컴포넌트는 도메인 타입을 알지 않는다.
- 삭제와 중요한 상태 변경은 공통 확인 대화상자를 사용하되 문구와 영향은 기능에서 전달한다.
- 사용자 입력 채용공고 원본 텍스트와 자기소개서 내용은 일반 텍스트로 렌더링한다. HTML 지원이 필요해질 때 별도 정제 정책을 설계한다.

## 9. 테스트 전략

- Vitest와 React Testing Library를 사용한다.
- 스키마와 순수 매핑 함수는 단위 테스트를 작성한다.
- 폼은 입력, 클라이언트 검증, 서버 필드 오류 연결, 성공 동작을 테스트한다.
- 목록은 로딩, 빈 데이터, 오류, 필터·페이지 변경을 테스트한다.
- 보호 라우트, 인증 만료, 중요 작업 확인을 통합 수준으로 테스트한다.
- 공통 보호 내비게이션의 노출 범위, 현재 메뉴, 화면 이동과 로그아웃을 테스트한다.
- URL 기반 목록 검색은 초기 URL 복원, 새 검색의 페이지 초기화, 조건 초기화와 빈 결과를 테스트한다.
- API를 실제 구현 세부사항으로 모킹하기보다 네트워크 경계에서 계약 형태로 대체한다.
- 구현 세부 클래스나 내부 상태가 아니라 사용자가 보는 결과와 동작을 검증한다.

## 10. 초기 단계에서 도입하지 않는 것

- Tailwind CSS
- 대규모 UI 컴포넌트 라이브러리
- 근거 없는 전역 상태 관리 도구
- 백엔드와 프론트엔드 간 생성 코드 또는 타입 직접 공유
- MVP에 필요하지 않은 디자인 시스템과 복잡한 마이크로 프론트엔드 구조
