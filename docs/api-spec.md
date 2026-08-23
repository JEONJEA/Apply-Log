# ApplyLog MVP REST API 계약

## 1. 계약 원칙

- Base URL은 `/api/v1`이다.
- JSON 요청·응답은 `application/json; charset=UTF-8`, 파일 업로드는 `multipart/form-data`를 사용한다.
- 보호 API는 `Authorization: Bearer <access-token>`이 필요하다.
- 식별자는 UUID 문자열이다.
- 날짜·시간은 ISO 8601 오프셋 포함 문자열로 받고 UTC로 저장하며 응답은 UTC의 `Z` 형식을 기본으로 한다.
- 날짜만 필요한 값은 `YYYY-MM-DD`, 일시는 `2026-07-16T09:00:00Z` 형식을 사용한다.
- `null 가능`으로 표시한 필드만 JSON `null`을 반환할 수 있다. 목록은 데이터가 없으면 `null`이 아니라 빈 배열을 반환한다.
- 요청 DTO와 응답 DTO, 목록 항목과 상세 응답을 분리한다.
- 프론트엔드는 백엔드 Entity 전체를 알 필요가 없다. API는 화면에 필요한 필드만 노출한다.
- `storageKey`, `providerUserId`, 공급자 토큰, 내부 연관관계와 서버 전용 필드는 응답하지 않는다.
- 개별 자원 삭제는 기존 물리 삭제를 유지한다. 기업과 지원 기록 aggregate 삭제는 휴지통 API를 사용하며 30일 뒤 자동 영구 삭제한다.
- 사용자가 소유하지 않은 자원은 정보 노출 방지를 위해 존재하지 않는 자원과 동일하게 `404 Not Found`로 처리한다.

## 2. 공통 형식

### 2.1 페이지 요청과 응답

- `page`: 0부터 시작, 기본값 0
- `size`: 기본값 20, 최대값 100
- `sort`: 엔드포인트가 허용한 필드만 `field,direction` 형식으로 사용

```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0,
  "first": true,
  "last": true
}
```

### 2.2 오류 응답

```json
{
  "timestamp": "2026-07-16T09:00:00Z",
  "status": 400,
  "code": "INVALID_INPUT",
  "message": "요청값이 올바르지 않습니다.",
  "path": "/api/v1/applications",
  "fieldErrors": [
    { "field": "applicationYear", "reason": "4자리 연도여야 합니다." }
  ]
}
```

`fieldErrors`는 필드 오류가 없으면 빈 배열이다. 프론트엔드는 `field`를 폼 필드에 연결하고 연결할 수 없는 오류는 일반 오류로 표시한다.

| 상태 | 의미 | 대표 코드 |
|---:|---|---|
| 400 | 형식·검증 실패 | `INVALID_INPUT` |
| 401 | 인증 없음·만료·교환 실패 | `UNAUTHORIZED`, `INVALID_TOKEN` |
| 404 | 자원 없음 또는 소유권 없음 | `RESOURCE_NOT_FOUND` |
| 409 | 순서 중복, 참조·상태 충돌 | `DUPLICATE_RESOURCE`, `RESOURCE_CONFLICT` |
| 400 | 파일 크기·확장자·MIME·파일명 검증 실패 | `INVALID_INPUT` |
| 500 | 예상하지 못한 서버 오류 | `INTERNAL_ERROR` |

### 2.3 상태 확인 API

초기 구성과 프론트엔드 연결 확인에 사용하는 공개 API다. 데이터베이스나 도메인 상태를 반환하지 않는다.

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `GET /health` | X | 없음 | 없음 | 없음 | `200 HealthResponse` | 500 |

Base URL을 포함한 전체 경로는 `GET /api/v1/health`다.

```json
{
  "status": "UP"
}
```

## 3. Enum

| 이름 | 값 |
|---|---|
| ApplicationHalf | `FIRST_HALF`, `SECOND_HALF` |
| EmploymentType | `FULL_TIME`, `INTERN`, `CONTRACT`, `PART_TIME`, `OTHER` |
| ApplicationStatus | `PLANNED`, `APPLIED`, `IN_PROGRESS`, `PASSED`, `FAILED`, `WITHDRAWN` |
| StageStatus | `PENDING`, `IN_PROGRESS`, `PASSED`, `FAILED`, `SKIPPED` |
| CoverLetterAnswerStatus | `DRAFT`, `SUBMITTED` |
| SubmissionFileType | `RESUME`, `COVER_LETTER`, `PORTFOLIO`, `CAREER_DESCRIPTION`, `CERTIFICATE`, `OTHER` |
| JobPostingAttachmentType | `SCREENSHOT`, `PDF`, `TEXT`, `OTHER` |
| InquiryStatus | `RECEIVED`, `IN_PROGRESS`, `ANSWERED`, `RESOLVED` |
| InquiryMessageRole | `USER`, `ADMIN` |

Enum 전송값은 위 문자열을 그대로 사용한다. 프론트엔드 표시 문구는 별도 매핑한다.

## 4. 인증 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `GET /oauth2/authorization/google` | X | 없음 | 없음 | 없음 | Google Redirect | OAuth 오류 |
| `GET /oauth2/authorization/naver` | X | 없음 | 없음 | 없음 | Naver Redirect | OAuth 오류 |
| `GET /login/oauth2/code/{provider}` | X | `google`/`naver` | 공급자 `code`, `state` | 없음 | Frontend Redirect | OAuth 오류 |
| `POST /auth/oauth/exchange` | X | 없음 | 없음 | `OAuthExchangeRequest` | `200 TokenResponse` | 400, 401 |
| `POST /auth/refresh` | X | 없음 | 없음 | `RefreshRequest` | `200 TokenResponse` | 400, 401 |
| `POST /auth/logout` | O | 없음 | 없음 | `RefreshRequest` | `204` | 401 |
| `POST /auth/activity` | O | 없음 | 없음 | 없음 | `204` | 401 |
| `GET /users/me` | O | 없음 | 없음 | 없음 | `200 UserResponse` | 401 |

OAuth 진입점과 공급자 callback은 `/api/v1` 바깥의 Spring Security 엔드포인트다. Google은 OIDC `openid profile email`, Naver는 `name email profile_image`를 요청한다. 공급자 callback 성공 시 고정된 프론트엔드 URL로 다음처럼 이동하며 JWT나 공급자 토큰을 URL에 넣지 않는다.

```text
http://localhost:5173/oauth/callback?code=<short-lived-one-time-code>
```

`OAuthExchangeRequest`:

```json
{
  "code": "one-time-code"
}
```

코드는 기본 120초 TTL로 Redis에 해시 키로 저장되고 원자적으로 한 번만 소비된다. 누락, 만료, 재사용, 알 수 없는 코드는 `401 INVALID_TOKEN`이다. Spring Security가 Authorization Request를 세션에 저장해 `state`를 검증하며 운영 세션은 Redis에서 공유한다. 실패는 고정 로그인 URL의 `?error=oauth_failed`로만 이동하고 내부 예외를 노출하지 않는다.

교환·재발급 성공:

```json
{
  "tokenType": "Bearer",
  "accessToken": "...",
  "accessTokenExpiresIn": 1800,
  "refreshToken": "...",
  "refreshTokenExpiresIn": 1209600
}
```

`RefreshRequest`는 `refreshToken` 필수 문자열을 받는다. 액세스 토큰 수명은 30분, 리프레시 토큰 수명은 14일이다. 액세스 토큰은 사용자 UUID를 subject로, `role`을 권한 claim으로 포함한다.

재발급은 사용자별 현재 리프레시 토큰만 허용하는 회전 방식이다. Redis 키에는 사용자 UUID만 포함하고 값에는 토큰 원문 대신 SHA-256 해시를 저장한다. 회전은 기존 해시 비교와 새 해시 저장을 원자적으로 처리하므로 이미 사용된 이전 토큰은 `401 INVALID_TOKEN`으로 거부한다. 로그아웃은 인증 사용자의 Redis 리프레시 토큰을 삭제하며 이후 재발급을 거부한다.

로그인·OAuth code 교환 성공 시 Redis에 `auth:idle:{userId}` 유휴 세션 키를 기본 30분 TTL로 생성한다. 보호 API의 인증 필터와 `POST /auth/activity`는 키가 존재하는 경우 TTL을 다시 30분으로 연장한다. 키가 만료된 사용자의 보호 API는 `401 SESSION_EXPIRED`를 반환하고 현재 리프레시 토큰도 폐기한다. `AUTH_IDLE_TIMEOUT`으로 기본 유휴 시간을 변경할 수 있으며 프론트엔드의 `VITE_AUTH_IDLE_TIMEOUT_SECONDS`와 같은 값으로 설정한다.

현재 사용자 응답:

```json
{
  "id": "60ed0e28-e812-449f-a92c-51d2f78bb539",
  "email": "user@example.com",
  "name": "사용자명",
  "profileImageUrl": "https://example.com/profile.png",
  "providers": ["GOOGLE"],
  "role": "USER"
}
```

`email`, `profileImageUrl`은 `null`일 수 있다. `name`은 공급자 값이 없으면 `Google 사용자` 또는 `네이버 사용자`다. 공급자 이메일이 같아도 다른 `User`이며 식별은 `provider + providerUserId`로 한다.

MVP 웹 클라이언트는 액세스 토큰을 메모리에 보관하고 리프레시 토큰을 현재 탭의 `sessionStorage`에 임시 보관한다. 이는 XSS에 의해 토큰이 노출될 수 있는 한계가 있으며, 추후 HttpOnly Secure Cookie 방식으로 변경한다. 기존 `POST /auth/signup`, `POST /auth/login`은 매핑이 제거되어 `404 RESOURCE_NOT_FOUND`다. 누락·만료·변조 액세스 토큰과 유효하지 않은 리프레시 토큰은 `401`이며, 인증 필터는 `UNAUTHORIZED`, 토큰 API는 `INVALID_TOKEN`, 유휴 세션 만료는 `SESSION_EXPIRED`를 사용한다.

## 5. 기업 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /companies` | O | 없음 | 없음 | `CompanyCreateRequest` | `201 CompanyResponse` | 400, 401 |
| `GET /companies` | O | 없음 | `name?`, `page?`, `size?`, `sort?` | 없음 | `200 Page<CompanyResponse>` | 400, 401 |
| `GET /companies/{companyId}` | O | `companyId: UUID` | 없음 | 없음 | `200 CompanyResponse` | 401, 404 |
| `PATCH /companies/{companyId}` | O | `companyId: UUID` | 없음 | `CompanyUpdateRequest` | `200 CompanyResponse` | 400, 401, 404 |
| `DELETE /companies/{companyId}` | O | `companyId: UUID` | 없음 | 없음 | `204` | 401, 404, 409 |
| `GET /companies/{companyId}/deletion-preview` | O | `companyId: UUID` | 없음 | 없음 | `200 CompanyDeletionPreviewResponse` | 401, 404 |
| `POST /companies/{companyId}/trash` | O | `companyId: UUID` | 없음 | `CompanyTrashRequest` | `200 CompanyTrashResponse` | 400, 401, 404, 409 |

기업 생성 요청:

```json
{ "name": "Apply Corp", "memo": "채용 페이지 확인" }
```

`name`은 필수, `memo`는 `null` 가능이다. 수정은 포함한 필드만 변경하며 `memo: null`은 메모 삭제를 뜻한다. 목록의 `name`은 부분 일치이고 기본 정렬은 `updatedAt,desc`다.

기업 상세 성공:

```json
{
  "id": "0d68f4ea-5ee0-40af-b755-d940c42849b1",
  "name": "Apply Corp",
  "memo": "채용 페이지 확인",
  "createdAt": "2026-07-01T01:00:00Z",
  "updatedAt": "2026-07-16T09:00:00Z"
}
```

기업 목록과 상세는 현재 `CompanyResponse`를 공통으로 사용하며 `id`, `name`, `memo`, `createdAt`, `updatedAt`을 반환한다. 같은 사용자의 동일 기업명 중복은 허용한다. `POST /trash`의 `confirmationName`은 앞뒤 공백 제거 후 서버 기업명과 정확히 일치해야 한다. 응답은 `deletionGroupId`, 기업 ID·이름, `deletedAt`, `purgeAt`, `retentionDays`를 반환한다. 기존 `DELETE`는 하위 공고가 없는 기업만 휴지통으로 이동하는 호환 API이며 하위 공고가 있으면 새 확인형 API 사용을 요구하는 `409`다.

삭제 미리보기는 기업 ID·이름, 채용공고·지원·전형·자기소개서 문항·답변·제출 파일·공고 자료 개수(0 포함), `retentionDays=30`, 실행 시점 기준 예상 `purgeAt`을 반환한다. 두 API 모두 현재 사용자 소유권을 확인한다.

### 5.1 사용자 휴지통 API

| 메서드·경로 | 인증 | 성공 | 주요 오류 |
|---|---:|---|---|
| `GET /trash/companies` | O | `200 TrashCompanyResponse[]` | 401 |
| `GET /trash/companies/{deletionGroupId}` | O | `200 TrashCompanyResponse` | 401, 404 |
| `POST /trash/companies/{deletionGroupId}/restore` | O | `200 CompanyRestoreResponse` | 401, 404, 409 |

목록·상세는 기업명, 삭제·영구 삭제 예정 시각, 올림 계산한 남은 보관 일수, 자원별 개수, 전체 파일 개수와 복구 가능 여부만 반환한다. 본문이나 `storageKey`는 노출하지 않는다. 다른 사용자 그룹과 `TRASHED`가 아닌 그룹은 일반 조회에서 `404`다. 복구는 `TRASHED`, `now < purgeAt`, 그룹 행 개수 일치와 실제 파일 존재를 모두 요구하며 전체 삭제 필드를 원자적으로 초기화한다.

## 6. 채용공고 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /job-postings` | O | 없음 | 없음 | `JobPostingCreateRequest` | `201 JobPostingDetail` | 400, 401, 404 |
| `GET /job-postings` | O | 없음 | `companyId?`, `title?`, `position?`, `deadlineFrom?`, `deadlineTo?`, 페이지 | 없음 | `200 Page<JobPostingSummary>` | 400, 401 |
| `GET /job-postings/{jobPostingId}` | O | `jobPostingId: UUID` | 없음 | 없음 | `200 JobPostingDetail` | 401, 404 |
| `PATCH /job-postings/{jobPostingId}` | O | `jobPostingId: UUID` | 없음 | `JobPostingUpdateRequest` | `200 JobPostingDetail` | 400, 401, 404 |
| `DELETE /job-postings/{jobPostingId}` | O | `jobPostingId: UUID` | 없음 | 없음 | `204` | 401, 404 |

생성 요청:

```json
{
  "companyId": "0d68f4ea-5ee0-40af-b755-d940c42849b1",
  "title": "2026 백엔드 개발자 채용",
  "position": "Backend Engineer",
  "recruitmentStartAt": "2026-07-01T09:00:00+09:00",
  "recruitmentDeadlineAt": "2026-07-31T18:00:00+09:00",
  "sourceUrl": "https://example.com/jobs/1",
  "originalContent": "채용공고 원본 텍스트"
}
```

`companyId`만 필수다. `title`, `position`, `recruitmentStartAt`, `recruitmentDeadlineAt`, `sourceUrl`, `originalContent`는 `null` 가능이다. 시작과 마감이 모두 있으면 시작 일시는 마감보다 빨라야 한다. 수정은 포함한 필드만 변경하며 명시적인 `null`로 선택 필드를 지울 수 있다.

상세 성공:

```json
{
  "id": "7dc6cff7-b93e-4666-a58c-90a36d1dc462",
  "companyId": "0d68f4ea-5ee0-40af-b755-d940c42849b1",
  "companyName": "Apply Corp",
  "title": "2026 백엔드 개발자 채용",
  "position": "Backend Engineer",
  "recruitmentStartAt": "2026-07-01T00:00:00Z",
  "recruitmentDeadlineAt": "2026-07-31T09:00:00Z",
  "sourceUrl": "https://example.com/jobs/1",
  "originalContent": "채용공고 원본 텍스트",
  "createdAt": "2026-07-01T00:00:00Z",
  "updatedAt": "2026-07-16T09:00:00Z"
}
```

`JobPostingSummary`는 `id`, `companyId`, `companyName`, `title`, `position`, `recruitmentStartAt`, `recruitmentDeadlineAt`, `sourceUrl`, `createdAt`, `updatedAt`을 반환하며 `originalContent`는 포함하지 않는다. 상세는 같은 필드와 `originalContent`를 반환한다. 기업 연결 외 공고 세부 필드는 모두 `null` 가능하다. 같은 사용자의 지원 기록이 연결된 채용공고 삭제는 `409 RESOURCE_CONFLICT`와 `연결된 지원 기록이 있어 채용공고를 삭제할 수 없습니다.` 메시지를 반환한다. 지원 기록을 삭제한 뒤에는 채용공고를 물리 삭제할 수 있으며 연결 첨부파일의 실제 파일과 메타데이터도 함께 삭제한다.

## 7. 채용공고 원본 파일 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /job-postings/{jobPostingId}/attachments` | O | `jobPostingId: UUID` | 없음 | multipart `file`, `attachmentType`, `description?` | `201 AttachmentResponse` | 400, 401, 404, 500 |
| `GET /job-postings/{jobPostingId}/attachments` | O | `jobPostingId: UUID` | 없음 | 없음 | `200 AttachmentResponse[]` | 401, 404 |
| `GET /job-postings/{jobPostingId}/attachments/{attachmentId}` | O | 두 UUID | 없음 | 없음 | `200 AttachmentResponse` | 401, 404 |
| `GET /job-postings/{jobPostingId}/attachments/{attachmentId}/download` | O | 두 UUID | 없음 | 없음 | `200 binary` | 401, 404 |
| `GET /job-postings/{jobPostingId}/attachments/{attachmentId}/preview` | O | 두 UUID | 없음 | 없음 | `200 binary` | 400, 401, 404, 500 |
| `PATCH /job-postings/{jobPostingId}/attachments/{attachmentId}` | O | 두 UUID | 없음 | `AttachmentUpdateRequest` | `200 AttachmentResponse` | 400, 401, 404 |
| `DELETE /job-postings/{jobPostingId}/attachments/{attachmentId}` | O | 두 UUID | 없음 | 없음 | `204` | 401, 404 |

업로드의 `file`과 `attachmentType`은 필수이고 `description`은 선택이다. 파일은 20MB 이하이며 PDF, PNG, JPG, JPEG, WEBP, TXT를 허용한다. 같은 유형을 여러 개 등록할 수 있다. 수정은 `attachmentType`, `description` 중 하나 이상을 보내며 파일 바이트는 교체하지 않는다.

메타데이터 성공:

```json
{
  "id": "487d4b49-8255-463c-a806-89f67b61bc32",
  "jobPostingId": "7dc6cff7-b93e-4666-a58c-90a36d1dc462",
  "attachmentType": "SCREENSHOT",
  "originalFileName": "posting.png",
  "contentType": "image/png",
  "fileSize": 345678,
  "description": "공고 메인 화면",
  "createdAt": "2026-07-16T09:00:00Z",
  "updatedAt": "2026-07-16T09:00:00Z",
  "downloadUrl": "/api/v1/job-postings/7dc6cff7-b93e-4666-a58c-90a36d1dc462/attachments/487d4b49-8255-463c-a806-89f67b61bc32/download"
}
```

`description`은 `null` 가능이고 나머지는 필수다. `storageKey`와 서버 파일시스템 경로는 반환하지 않는다. URL의 `attachmentId`가 `jobPostingId`에 속하지 않거나 부모가 현재 사용자 소유가 아니면 `404`다. 다운로드는 검증된 `Content-Type`, `Content-Length`와 UTF-8 파일명을 포함한 안전한 `Content-Disposition: attachment`를 반환한다. 미리보기는 PNG, JPEG, WEBP, PDF, TXT만 허용하고 같은 소유권 검증 후 원본 `Content-Type`, `Content-Length`, `Content-Disposition: inline`을 반환한다. 미지원 MIME은 `400`, 실제 파일 누락은 공통 저장소 오류로 처리한다.

새 지원 기록, 채용공고 단독 생성과 지원·채용공고 상세 수정 UI는 별도 통합 API 없이 채용공고 API와 위 파일 API를 조합한다. 생성 UI는 `POST /job-postings` 응답의 실제 `id`를 받은 뒤 로컬 대기 파일만 `POST /job-postings/{id}/attachments`로 업로드한다. 일부 업로드가 실패하면 생성된 공고와 성공 파일은 유지하고 실패 파일만 다시 전송한다.

수정 UI는 `PATCH /job-postings/{id}`의 기본 정보·`originalContent` → 기존 원본 파일 메타데이터 → 신규 원본 파일 → 삭제 예정 원본 파일 순으로 처리한다. 각 성공 응답의 실제 `id`와 메타데이터를 로컬 편집 기준선으로 즉시 갱신하므로 일부 실패 재시도에서 성공한 PATCH·POST·DELETE를 반복하지 않는다. 이는 기존 REST API를 조합하는 프론트엔드 저장 규칙이며 API 요청·응답 계약 변경은 아니다.

## 8. 지원 기록 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /applications` | O | 없음 | 없음 | `ApplicationCreateRequest` | `201 ApplicationDetail` | 400, 401, 404 |
| `GET /applications` | O | 없음 | `year?`, `half?`, `companyName?`, `position?`, `status?`, `employmentType?`, 페이지 | 없음 | `200 Page<ApplicationSummary>` | 400, 401 |
| `GET /applications/{applicationId}` | O | `applicationId: UUID` | 없음 | 없음 | `200 ApplicationDetail` | 401, 404 |
| `PATCH /applications/{applicationId}` | O | `applicationId: UUID` | 없음 | `ApplicationUpdateRequest` | `200 ApplicationDetail` | 400, 401, 404 |
| `DELETE /applications/{applicationId}` | O | `applicationId: UUID` | 없음 | 없음 | `204` | 401, 404 |

`status`와 `employmentType` Query Parameter는 반복해 복수 값을 전달할 수 있다. 기업명과 직무는 대소문자를 구분하지 않는 부분 일치다. 페이지 기본 크기는 20, 최대 크기는 100이고 기본 정렬은 `updatedAt,desc`다. 정렬 필드는 `updatedAt`, `createdAt`, `applicationYear`, `appliedAt`, `status`만 허용한다.

생성 요청:

```json
{
  "jobPostingId": "7dc6cff7-b93e-4666-a58c-90a36d1dc462",
  "applicationYear": 2026,
  "half": "SECOND_HALF",
  "appliedAt": "2026-07-15T14:30:00+09:00",
  "employmentType": "FULL_TIME",
  "status": "APPLIED",
  "recruitmentStartAt": "2026-07-01T00:00:00Z",
  "recruitmentDeadlineAt": "2026-07-31T09:00:00Z",
  "nextStage": { "stageId": "931df180-772a-44c6-b4bd-ef82ee0a82d3", "name": "1차 면접", "scheduledAt": "2026-08-12T05:00:00Z", "status": "PENDING" },
  "memo": "채용 사이트로 제출"
}
```

`jobPostingId`, `temporaryTitle`, `pageTitle`은 모두 선택이다. 제목이 비어 있으면 서버가 `pageTitle: "제목 없음"`으로 저장한다. 새 문서형 지원 기록은 기업·공고 없이 `jobPostingId: null`로 생성할 수 있으며, 문서의 기업명 섹션은 `companyNameSnapshot`으로 함께 보내 목록의 기업별 보기·검색에 사용한다. `positionSnapshot`도 선택 입력이다. `applicationYear`, `half`, `employmentType`, `appliedAt`, `status`, `memo`는 모두 `null` 가능하다. 시즌 값은 `appliedAt`에서 자동 계산하지 않는다. 기업은 있지만 공고 세부 내용이 없으면 임의의 공고명·직무·날짜를 채우지 않은 채용공고에 연결할 수 있다.

목록 항목 성공:

```json
{
  "id": "d82efb88-3b3a-4757-873b-423e893d40b8",
  "jobPostingId": "7dc6cff7-b93e-4666-a58c-90a36d1dc462",
  "companyId": "0d68f4ea-5ee0-40af-b755-d940c42849b1",
  "companyName": "Apply Corp",
  "jobPostingTitle": "2026 백엔드 개발자 채용",
  "position": "Backend Engineer",
  "applicationYear": 2026,
  "half": "SECOND_HALF",
  "employmentType": "FULL_TIME",
  "status": "APPLIED",
  "appliedAt": "2026-07-15T05:30:00Z",
  "createdAt": "2026-07-15T05:30:00Z",
  "updatedAt": "2026-07-16T09:00:00Z"
}
```

상세는 `id`, `jobPosting: { id, companyId, companyName, title, position }`, `temporaryTitle`, `pageTitle`, `companyNameSnapshot`, `positionSnapshot`, `applicationYear`, `half`, `employmentType`, `appliedAt`, `status`, `memo`, `createdAt`, `updatedAt`을 반환한다. 목록은 평면 공고 정보와 페이지 제목·스냅샷, `recruitmentStartAt`, `recruitmentDeadlineAt`, 선택 `nextStage`를 반환한다. `nextStage`는 미래 `scheduledAt`이 있고 `FAILED`·`SKIPPED`가 아닌 단계 중 가장 가까운 하나이며, 목록의 현재 페이지 지원 ID들을 한 번에 조회해 채운다. `appliedAt`과 `memo`는 `null` 가능이며 원문, 전형, 자기소개서와 파일은 포함하지 않는다. 수정 요청에서는 `jobPostingId`를 변경할 수 없고 `pageTitle`, `companyNameSnapshot`, `positionSnapshot`, `applicationYear`, `half`, `employmentType`, `appliedAt`, `status`, `memo` 중 하나 이상을 보내야 한다. `pageTitle`을 비우면 `제목 없음`으로 저장한다.

지원 기록 삭제는 즉시 물리 삭제하지 않고 `TrashDeletionGroup(rootType=APPLICATION)`으로 이동한다. `/trash/companies` 응답에는 기업 그룹과 지원 기록 그룹이 함께 포함되며, 지원 기록 그룹은 `rootType`, `rootId`, `rootName`과 문서·Asset 개수를 반환한다. 기존 restore 경로로 복구할 수 있고, 보관 기간이 지나면 파일과 데이터가 함께 영구 삭제된다.

## 8.1 지원 페이지 문서·Asset API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `GET /applications/{applicationId}/document` | O | `applicationId: UUID` | 없음 | 없음 | `200 ApplicationDocumentResponse` | 401, 404 |
| `PUT /applications/{applicationId}/document` | O | `applicationId: UUID` | 없음 | `ApplicationDocumentUpdateRequest` | `200 ApplicationDocumentResponse` | 400, 401, 404, 409 |
| `POST /applications/{applicationId}/assets` | O | `applicationId: UUID` | 없음 | multipart `file`, `purpose`, `description?` | `201 ApplicationAssetResponse` | 400, 401, 404, 500 |
| `GET /applications/{applicationId}/assets` | O | `applicationId: UUID` | 없음 | 없음 | `200 ApplicationAssetResponse[]` | 401, 404 |
| `GET /applications/{applicationId}/assets/{assetId}/download` | O | 두 UUID | 없음 | 없음 | `200 binary` | 401, 404 |
| `GET /applications/{applicationId}/assets/{assetId}/preview` | O | 두 UUID | 없음 | 없음 | `200 binary` | 400, 401, 404, 500 |
| `DELETE /applications/{applicationId}/assets/{assetId}` | O | 두 UUID | 없음 | 없음 | `204` | 401, 404, 500 |

문서 응답은 `schemaVersion`, `content`, `revision`을 반환한다. `content`는 다음 7개 배열을 항상 포함하는 JSON 객체다: `COMPANY_NAME`, `COMPANY_INFO`, `APPLICATION_PERIOD`, `RECRUITMENT_STAGE`, `COVER_LETTER`, `JOB_POSTING`, `SUBMISSION`. 블록은 문서 편집기에서 검증한 JSON으로 저장하며 현재 `paragraph`, `link`, `image`, `file`, `cover_question`을 사용한다. `cover_question`은 `question`(최대 5,000 Unicode 코드 포인트), 선택 `characterLimit`(1~20,000), `answerBlocks`, `answerStatus`(`DRAFT|SUBMITTED`), 선택 `submittedAt`을 가진다. 답변 텍스트 합계는 20,000 Unicode 코드 포인트 이하다. 이미지·파일 블록은 `assetId`만 참조하고 저장 키는 노출하지 않는다.

문서 수정 요청의 `content.schemaVersion`은 현재 `1`이어야 하며 모든 섹션 배열을 보내야 한다. 최초 문서는 `revision: 0`으로 생성되고 이후 저장은 현재 revision과 일치해야 한다. 다른 revision이면 `409 RESOURCE_CONFLICT`다. 클라이언트는 새 Asset을 업로드해 얻은 ID를 문서에 참조하고, 문서 저장이 성공한 뒤에만 제거된 Asset을 삭제한다. URL의 지원 기록 소유권은 문서와 Asset 조회·변경·다운로드·미리보기 모두에서 확인하며, 다른 사용자의 자원이나 부모가 다른 Asset은 `404`로 처리한다.

Asset의 `purpose`는 `INLINE_IMAGE`, `ATTACHMENT`, `SUBMISSION`이다. 파일은 20MB 이하이며 PDF, DOC, DOCX, HWP, HWPX, PPT, PPTX, XLS, XLSX, TXT, PNG, JPG, JPEG, WEBP를 허용한다. 응답에는 `id`, `purpose`, `originalFileName`, `contentType`, `fileSize`, `description`, `createdAt`, `updatedAt`만 포함하고 `storageKey`는 반환하지 않는다. 다운로드는 `attachment`, 미리보기는 `inline` Content-Disposition을 사용한다.

## 9. 전형 단계 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /applications/{applicationId}/stages` | O | `applicationId: UUID` | 없음 | `StageCreateRequest` | `201 StageResponse` | 400, 401, 404, 409 |
| `GET /applications/{applicationId}/stages` | O | `applicationId: UUID` | 없음 | 없음 | `200 StageResponse[]` | 401, 404 |
| `GET /applications/{applicationId}/stages/{stageId}` | O | 두 UUID | 없음 | 없음 | `200 StageResponse` | 401, 404 |
| `PATCH /applications/{applicationId}/stages/{stageId}` | O | 두 UUID | 없음 | `StageUpdateRequest` | `200 StageResponse` | 400, 401, 404, 409 |
| `DELETE /applications/{applicationId}/stages/{stageId}` | O | 두 UUID | 없음 | 없음 | `204` | 401, 404 |

생성 요청:

```json
{
  "name": "1차 면접",
  "sequence": 2,
  "scheduledAt": "2026-08-10T10:00:00+09:00",
  "completedAt": null,
  "status": "PENDING",
  "memo": "화상 면접"
}
```

`name`, 1 이상의 `sequence`, `status`는 필수다. `name`은 앞뒤 공백을 제거해 저장하며 최대 255자다. `scheduledAt`, `completedAt`, `memo`는 `null` 가능이며 두 일시의 선후 관계를 제한하지 않는다. 같은 지원의 순서 중복은 `409 RESOURCE_CONFLICT`와 `같은 지원 기록에 동일한 전형 순서를 사용할 수 없습니다.` 메시지로 응답한다.

성공 응답은 요청 필드에 `id`, `applicationId`, `createdAt`, `updatedAt`을 추가한다. 목록은 `sequence` 오름차순이며 페이지네이션하지 않는다. URL의 `applicationId`와 `stageId`의 실제 소속이 다르거나 현재 사용자가 부모 지원 기록을 소유하지 않으면 모두 `404`로 처리한다. 단계 하나를 삭제해도 남은 순서를 재정렬하지 않으며, 부모 `Application` 삭제 시 단계도 함께 물리 삭제한다. `Application.status`는 전체 상위 상태, `StageResponse.status`는 개별 단계 상태이며 서로 자동 동기화하지 않는다.

## 10. 자기소개서 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /applications/{applicationId}/cover-letter/questions` | O | `applicationId: UUID` | 없음 | `QuestionCreateRequest` | `201 QuestionResponse` | 400, 401, 404, 409 |
| `GET /applications/{applicationId}/cover-letter/questions` | O | `applicationId: UUID` | 없음 | 없음 | `200 QuestionWithAnswer[]` | 401, 404 |
| `GET /applications/{applicationId}/cover-letter/questions/{questionId}` | O | 두 UUID | 없음 | 없음 | `200 QuestionWithAnswer` | 401, 404 |
| `PATCH /applications/{applicationId}/cover-letter/questions/{questionId}` | O | 두 UUID | 없음 | `QuestionUpdateRequest` | `200 QuestionWithAnswer` | 400, 401, 404, 409 |
| `DELETE /applications/{applicationId}/cover-letter/questions/{questionId}` | O | 두 UUID | 없음 | 없음 | `204` | 401, 404 |
| `PUT /applications/{applicationId}/cover-letter/questions/{questionId}/answer` | O | `applicationId`, `questionId` | 없음 | `AnswerUpsertRequest` | `200 AnswerResponse` | 400, 401, 404 |
| `DELETE /applications/{applicationId}/cover-letter/questions/{questionId}/answer` | O | `applicationId`, `questionId` | 없음 | 없음 | `204` | 401, 404 |

문항 생성 요청:

```json
{
  "content": "지원 동기와 입사 후 목표를 작성해 주세요.",
  "sequence": 1,
  "characterLimit": 1000
}
```

`sequence`는 필수이며 1 이상이다. `content`는 답변만 먼저 기록할 수 있도록 `null` 가능하고, 입력된 경우 앞뒤 공백을 제거하며 최대 5,000 Unicode 코드 포인트다. `characterLimit`는 `null` 또는 1 이상 20,000 이하다. 같은 지원 기록의 순서 중복은 `409 RESOURCE_CONFLICT`와 `같은 지원 기록에 동일한 자기소개서 문항 순서를 사용할 수 없습니다.`로 응답한다. 문항 삭제 후 남은 순서를 자동 재정렬하지 않는다.

답변 저장 요청:

```json
{ "content": "답변 내용", "status": "DRAFT" }
```

`content`, `status`는 필수다. 빈 문자열은 거부하되 답변의 앞뒤 공백과 줄바꿈은 제거하지 않는다. 답변은 최대 20,000 Unicode 코드 포인트다. 문항의 `characterLimit`는 권장값이므로 초과 답변도 저장할 수 있다. `submittedAt`은 요청받지 않고 서버가 관리한다. `PUT`은 문항당 현재 답변 하나를 생성하거나 전체 교체하는 upsert이며 버전을 추가하지 않는다.

문항과 현재 답변 성공:

```json
{
  "id": "a166a96b-a35f-450b-81e4-ecf77c9ca099",
  "applicationId": "d82efb88-3b3a-4757-873b-423e893d40b8",
  "content": "지원 동기와 입사 후 목표를 작성해 주세요.",
  "sequence": 1,
  "characterLimit": 1000,
  "answer": {
    "id": "f2c9166e-62fc-42f3-8167-67d2e94506b2",
    "content": "답변 내용",
    "characterCount": 5,
    "status": "DRAFT",
    "submittedAt": null,
    "createdAt": "2026-07-16T09:00:00Z",
    "updatedAt": "2026-07-16T09:00:00Z"
  },
  "createdAt": "2026-07-16T09:00:00Z",
  "updatedAt": "2026-07-16T09:00:00Z"
}
```

`characterLimit`와 `answer`는 `null` 가능이다. 답변 `characterCount`는 Java `String.codePointCount`로 계산하며 공백과 줄바꿈을 포함한다. 프론트엔드는 `Array.from(content).length`로 같은 값을 계산한다. 답변의 `submittedAt`은 `DRAFT`면 `null`이다. `DRAFT`→`SUBMITTED` 때 설정하고 제출 상태 내용 수정에는 유지하며 `SUBMITTED`→`DRAFT` 때 초기화한다. 다시 제출하면 새 시각을 기록한다. 문항당 현재 답변 하나만 유지한다.

목록은 `sequence` 오름차순이며 페이지네이션하지 않는다. 현재 사용자가 부모 지원 기록을 소유하지 않거나 URL의 `applicationId`와 `questionId` 소속이 다르면 문항·답변 작업 모두 `404`로 처리한다. 문항 삭제는 현재 답변을, 부모 `Application` 삭제는 모든 문항과 답변을 함께 물리 삭제한다. 답변 길이 초과는 `답변은 최대 1,000자까지 작성할 수 있습니다.`와 같은 필드 오류로 응답한다.

## 11. 제출 파일 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /applications/{applicationId}/files` | O | `applicationId: UUID` | 없음 | multipart `file`, `fileType`, `description?` | `201 SubmissionFileResponse` | 400, 401, 404, 500 |
| `GET /applications/{applicationId}/files` | O | `applicationId: UUID` | 없음 | 없음 | `200 SubmissionFileResponse[]` | 401, 404 |
| `GET /applications/{applicationId}/files/{fileId}` | O | 두 UUID | 없음 | 없음 | `200 SubmissionFileResponse` | 401, 404 |
| `GET /applications/{applicationId}/files/{fileId}/download` | O | 두 UUID | 없음 | 없음 | `200 binary` | 401, 404 |
| `PATCH /applications/{applicationId}/files/{fileId}` | O | 두 UUID | 없음 | `SubmissionFileUpdateRequest` | `200 SubmissionFileResponse` | 400, 401, 404 |
| `DELETE /applications/{applicationId}/files/{fileId}` | O | 두 UUID | 없음 | 없음 | `204` | 401, 404 |

`file`, `fileType`은 필수이고 `description`은 선택이다. 파일은 20MB 이하이며 PDF, DOC, DOCX, HWP, HWPX, PPT, PPTX, XLS, XLSX, TXT, PNG, JPG, JPEG를 허용한다. 같은 유형을 여러 개 등록할 수 있다. 수정은 `fileType`, `description` 중 하나 이상을 보내며 파일 바이트 교체는 지원하지 않는다.

성공 응답:

```json
{
  "id": "4470be28-7c49-4737-b6b0-c9364777f5a8",
  "applicationId": "d82efb88-3b3a-4757-873b-423e893d40b8",
  "fileType": "RESUME",
  "originalFileName": "resume.pdf",
  "contentType": "application/pdf",
  "fileSize": 456789,
  "description": "지원 당시 최종본",
  "createdAt": "2026-07-16T09:00:00Z",
  "updatedAt": "2026-07-16T09:00:00Z",
  "downloadUrl": "/api/v1/applications/d82efb88-3b3a-4757-873b-423e893d40b8/files/4470be28-7c49-4737-b6b0-c9364777f5a8/download"
}
```

`description`은 `null` 가능이고 나머지는 필수다. `storageKey`와 서버 경로는 반환하지 않는다. URL의 파일 소속이 다르거나 부모 지원 기록을 소유하지 않으면 `404`다. 다운로드 헤더 규칙은 채용공고 원본 파일과 같다.

지원 상세의 전체 수정 UI는 변경된 기존 파일만 PATCH하고 신규 로컬 `File`만 POST한 뒤 삭제 예정 파일만 DELETE한다. POST 응답의 실제 `id`와 메타데이터를 편집 기준선으로 전환하며, 파일별 실패가 발생해도 성공 기준선과 실패한 로컬 입력을 함께 유지해 안전하게 재시도한다. 이는 프론트엔드 저장 조합 규칙이며 REST 계약 변경은 아니다.

두 파일 API는 요청 Content-Type·확장자·Apache Tika 실제 내용 탐지를 대조하고 실행·스크립트 유형을 차단한다. ZIP 기반 DOCX·PPTX·XLSX·HWPX는 내부 디렉터리·메타 파일 표식도 확인하고 HWP/HWPX의 OLE·ZIP 컨테이너 MIME 예외는 보수적으로 허용한다. 파일은 `FILE_STORAGE_ROOT` 아래 서버 생성 UUID 경로에 저장하며, 저장 실패 시 DB 행을 만들지 않고 DB 실패 시 파일을 보상 삭제한다. 실제 파일 삭제 실패는 메타데이터 및 부모 삭제를 중단한다.

## 12. 대시보드 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `GET /dashboard` | O | 없음 | 없음 | 없음 | `200 DashboardResponse` | 401 |

현재 로그인 사용자의 전체 지원 요약, 상태별 개수, 마감 임박 공고, 예정 전형과 최근 지원을 한 번에 반환한다. 세 목록은 각각 최대 5개다.

성공 응답:

```json
{
  "summary": {
    "totalApplications": 15,
    "plannedApplications": 3,
    "activeApplications": 5,
    "passedApplications": 2,
    "failedApplications": 4,
    "withdrawnApplications": 1
  },
  "applicationStatusCounts": [
    { "status": "PLANNED", "count": 3 },
    { "status": "APPLIED", "count": 2 },
    { "status": "IN_PROGRESS", "count": 3 },
    { "status": "PASSED", "count": 2 },
    { "status": "FAILED", "count": 4 },
    { "status": "WITHDRAWN", "count": 1 }
  ],
  "upcomingDeadlines": [{
    "jobPostingId": "7dc6cff7-b93e-4666-a58c-90a36d1dc462",
    "companyId": "0d68f4ea-5ee0-40af-b755-d940c42849b1",
    "companyName": "Apply Corp",
    "title": "2026 백엔드 개발자 채용",
    "position": "Backend Engineer",
    "deadline": "2026-07-31T09:00:00Z",
    "applicationExists": true
  }],
  "upcomingStages": [{
    "stageId": "931df180-772a-44c6-b4bd-ef82ee0a82d3",
    "applicationId": "d82efb88-3b3a-4757-873b-423e893d40b8",
    "stageName": "1차 면접",
    "stageStatus": "PENDING",
    "scheduledAt": "2026-08-10T01:00:00Z",
    "companyName": "Apply Corp",
    "jobPostingTitle": "2026 백엔드 개발자 채용",
    "position": "Backend Engineer"
  }],
  "recentApplications": [{
    "applicationId": "d82efb88-3b3a-4757-873b-423e893d40b8",
    "companyName": "Apply Corp",
    "jobPostingTitle": "2026 백엔드 개발자 채용",
    "position": "Backend Engineer",
    "applicationYear": 2026,
    "half": "SECOND_HALF",
    "employmentType": "FULL_TIME",
    "status": "IN_PROGRESS",
    "appliedAt": "2026-07-15T05:30:00Z",
    "updatedAt": "2026-07-21T00:00:00Z"
  }]
}
```

`activeApplications`는 `APPLIED`와 `IN_PROGRESS`의 합이다. `applicationStatusCounts`는 모든 `ApplicationStatus`를 Enum 순서로 포함하며 데이터가 없는 상태도 `count: 0`이다.

`upcomingDeadlines`는 현재 시각보다 마감이 늦은 현재 사용자의 공고를 마감 오름차순으로 최대 5개 반환한다. 같은 공고의 지원 기록이 하나 이상이면 `applicationExists`가 `true`이며 복수 지원이어도 공고는 한 번만 반환한다.

`upcomingStages`는 현재 사용자의 지원에 속하고 `scheduledAt`이 현재 시각보다 늦으며 상태가 `FAILED`, `SKIPPED`가 아닌 단계를 예정 시각 오름차순으로 최대 5개 반환한다. `Application.status`는 변경하지 않는다.

`recentApplications`는 현재 사용자의 지원을 `updatedAt` 내림차순으로 최대 5개 반환한다. `appliedAt`만 `null` 가능이며 상세 메모·전형·자기소개서·파일은 포함하지 않는다.

## 13. 문의 API

모든 문의 API는 JWT 인증이 필요하다. 사용자 API는 현재 사용자가 작성한 문의만 대상으로 하며, 소유하지 않은 문의와 메시지는 `404`로 처리한다. 문의 생성은 사용자별 10분 5회, 메시지 전송은 사용자별 10분 20회로 제한한다. Redis rate limit 저장소 장애 시에는 요청을 허용한다.

### 13.1 사용자 문의 API

| 메서드·경로 | 인증 | Body/Query | 성공 |
|---|---:|---|---|
| `POST /inquiries` | O | `title`, `content` | `201 InquiryResponse` |
| `GET /inquiries` | O | `page`, `size`, `sort` | `200 PageResponse<InquiryResponse>` |
| `GET /inquiries/{inquiryId}` | O | 없음 | `200 InquiryResponse` |
| `GET /inquiries/{inquiryId}/messages` | O | `beforeId`, `afterId`, `limit` | `200 InquiryMessagePageResponse` |
| `POST /inquiries/{inquiryId}/messages` | O | `content` | `200 InquiryMessageResponse` |

`title`은 필수 100자, `content`와 메시지는 필수 5,000자 제한이다. 문의 생성 시 상태는 `RECEIVED`이고 원문은 첫 `USER` 메시지로 저장한다. `RESOLVED` 문의에는 사용자가 메시지를 보낼 수 없으며, 일반 메시지를 보내면 상태가 `RECEIVED`로 변경된다.

목록의 `InquiryResponse`는 `id`, `title`, `content`, `status`, `adminAnswer`, `answeredAt`, `createdAt`, `updatedAt`을 반환한다. 메시지는 최초 50개를 생성 시각 오름차순으로 반환하며 `beforeId`는 이전 메시지, `afterId`는 이후 메시지를 조회한다. 응답은 `content`, `hasPrevious`, `hasNext`, `oldestId`, `newestId`를 포함한다.

### 13.2 관리자 문의 API

`/admin/inquiries` 경로는 DB 사용자 권한이 `ROLE_ADMIN`인 경우에만 접근할 수 있다.

| 메서드·경로 | 인증 | Body/Query | 성공 |
|---|---:|---|---|
| `GET /admin/inquiries` | `ADMIN` | `page`, `size`, `sort` | `200 PageResponse<AdminInquiryResponse>` |
| `GET /admin/inquiries/{inquiryId}` | `ADMIN` | 없음 | `200 AdminInquiryResponse` |
| `PATCH /admin/inquiries/{inquiryId}/answer` | `ADMIN` | `content` | `200 InquiryMessageResponse` |
| `PATCH /admin/inquiries/{inquiryId}/status` | `ADMIN` | `status` | `200 AdminInquiryResponse` |
| `GET /admin/inquiries/{inquiryId}/messages` | `ADMIN` | `beforeId`, `afterId`, `limit` | `200 InquiryMessagePageResponse` |
| `POST /admin/inquiries/{inquiryId}/messages` | `ADMIN` | `content` | `200 InquiryMessageResponse` |

관리자 답변은 `inquiry_messages`에 `ADMIN`으로 저장하고 `adminAnswer`, `answeredBy`, `answeredAt`을 갱신한 뒤 상태를 `ANSWERED`로 변경한다. `ANSWERED`는 상태 API에서 직접 지정할 수 없다. `RESOLVED` 문의에 답변하려면 먼저 `IN_PROGRESS`로 변경해야 한다.

## 14. 프론트엔드 연동 규칙

- 목록 화면은 Summary DTO, 상세 화면은 Detail DTO를 사용한다.
- 프론트엔드는 응답에 문서화되지 않은 Entity 필드를 기대하지 않는다.
- `null` 가능 필드는 화면에서 미입력 상태를 처리하고 빈 배열과 구분한다.
- 날짜·시간 문자열을 사용자 지역 시간대로 표시하되 원본 문자열을 암묵적으로 로컬 시간으로 해석하지 않는다.
- Mutation 성공 후 관련 목록과 상세 Query만 무효화한다.
- 파일 다운로드는 바이너리 응답과 `Content-Disposition`을 처리한다.
- API 오류의 `fieldErrors`는 폼에 연결하고 나머지 오류는 영역 또는 페이지 수준에 표시한다.

## 15. 구현 전 남은 확정 사항

- Spring Boot와 Node.js의 세부 버전
- 각 목록 API에서 허용할 정렬 필드 전체 목록
- CORS 허용 Origin과 개발·운영 API Base URL 정책
