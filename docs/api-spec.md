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
- `storageKey`, `passwordHash`, 내부 연관관계와 서버 전용 필드는 응답하지 않는다.
- MVP 삭제는 물리 삭제이며 성공 시 `204 No Content`를 반환한다.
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
| 401 | 인증 없음·만료·실패 | `UNAUTHORIZED`, `INVALID_CREDENTIALS` |
| 404 | 자원 없음 또는 소유권 없음 | `RESOURCE_NOT_FOUND` |
| 409 | 이메일·순서 중복, 참조·상태 충돌 | `DUPLICATE_RESOURCE`, `RESOURCE_CONFLICT` |
| 413 | 10MB 파일 크기 초과 | `FILE_TOO_LARGE` |
| 415 | 확장자 또는 MIME 유형 불허 | `UNSUPPORTED_FILE_TYPE` |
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
| SubmissionFileType | `RESUME`, `COVER_LETTER`, `PORTFOLIO`, `TRANSCRIPT`, `OTHER` |
| JobPostingAttachmentType | `SCREENSHOT`, `PDF`, `OTHER` |

Enum 전송값은 위 문자열을 그대로 사용한다. 프론트엔드 표시 문구는 별도 매핑한다.

## 4. 인증 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /auth/signup` | X | 없음 | 없음 | `SignupRequest` | `201 SignupResponse` | 400, 409 |
| `POST /auth/login` | X | 없음 | 없음 | `LoginRequest` | `200 TokenResponse` | 400, 401 |
| `POST /auth/refresh` | X | 없음 | 없음 | `RefreshRequest` | `200 TokenResponse` | 400, 401 |
| `POST /auth/logout` | O | 없음 | 없음 | `RefreshRequest` | `204` | 401 |
| `GET /users/me` | O | 없음 | 없음 | 없음 | `200 UserResponse` | 401 |

요청 예시:

```json
{
  "email": "user@example.com",
  "password": "safe-pass123"
}
```

`SignupRequest`와 `LoginRequest`는 같은 필드를 사용한다. 이메일과 비밀번호는 필수이며 `null`을 허용하지 않는다. 비밀번호는 8자 이상 72자 이하이며 영문과 숫자를 포함한다.

회원가입 성공:

```json
{
  "id": "60ed0e28-e812-449f-a92c-51d2f78bb539",
  "email": "user@example.com",
  "createdAt": "2026-07-16T09:00:00Z"
}
```

로그인·재발급 성공:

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

현재 사용자 응답:

```json
{
  "id": "60ed0e28-e812-449f-a92c-51d2f78bb539",
  "email": "user@example.com",
  "role": "USER"
}
```

MVP 웹 클라이언트는 액세스 토큰을 메모리에 보관하고 리프레시 토큰을 현재 탭의 `sessionStorage`에 임시 보관한다. 이는 XSS에 의해 토큰이 노출될 수 있는 한계가 있으며, 추후 응답·요청 계약을 HttpOnly Secure Cookie 방식으로 변경한다. 공통 Axios 처리는 동시 `401`에 대해 하나의 재발급 요청만 수행하고 원 요청은 최대 한 번만 재시도한다.

중복 이메일은 `409 DUPLICATE_EMAIL`, 로그인 실패는 이메일 존재 여부와 관계없이 동일한 `401 INVALID_CREDENTIALS`로 응답한다. 누락·만료·변조 액세스 토큰과 유효하지 않은 리프레시 토큰은 `401`이며, 인증 필터가 거부한 요청은 `UNAUTHORIZED`, 토큰 API가 거부한 요청은 `INVALID_TOKEN`을 사용한다.

## 5. 기업 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /companies` | O | 없음 | 없음 | `CompanyCreateRequest` | `201 CompanyResponse` | 400, 401 |
| `GET /companies` | O | 없음 | `name?`, `page?`, `size?`, `sort?` | 없음 | `200 Page<CompanyResponse>` | 400, 401 |
| `GET /companies/{companyId}` | O | `companyId: UUID` | 없음 | 없음 | `200 CompanyResponse` | 401, 404 |
| `PATCH /companies/{companyId}` | O | `companyId: UUID` | 없음 | `CompanyUpdateRequest` | `200 CompanyResponse` | 400, 401, 404 |
| `DELETE /companies/{companyId}` | O | `companyId: UUID` | 없음 | 없음 | `204` | 401, 404, 409 |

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

기업 목록과 상세는 현재 `CompanyResponse`를 공통으로 사용하며 `id`, `name`, `memo`, `createdAt`, `updatedAt`을 반환한다. 연결된 채용공고가 있으면 삭제는 `409 RESOURCE_CONFLICT`다. 같은 사용자의 동일 기업명 중복은 허용한다.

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
  "originalContent": "채용공고 원문"
}
```

`companyId`, `title`, `position`, `recruitmentDeadlineAt`은 필수다. `recruitmentStartAt`, `sourceUrl`, `originalContent`는 `null` 가능이다. 시작 일시가 있으면 마감보다 빨라야 한다. 수정은 포함한 필드만 변경한다.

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
  "originalContent": "채용공고 원문",
  "createdAt": "2026-07-01T00:00:00Z",
  "updatedAt": "2026-07-16T09:00:00Z"
}
```

`JobPostingSummary`는 `id`, `companyId`, `companyName`, `title`, `position`, `recruitmentStartAt`, `recruitmentDeadlineAt`, `sourceUrl`, `createdAt`, `updatedAt`을 반환하며 `originalContent`는 포함하지 않는다. 상세는 같은 필드와 `originalContent`를 반환한다. 시작 일시, URL, 원문은 `null` 가능이다. 같은 사용자의 지원 기록이 연결된 채용공고 삭제는 `409 RESOURCE_CONFLICT`와 `연결된 지원 기록이 있어 채용공고를 삭제할 수 없습니다.` 메시지를 반환한다. 지원 기록을 삭제한 뒤에는 채용공고를 물리 삭제할 수 있다. 첨부파일 정리는 파일 모듈 구현 시 추가한다.

## 7. 채용공고 첨부파일 API

이 절은 파일 모듈에서 구현할 확정 계약이며 현재 기업·채용공고 모듈에는 포함되지 않는다. 현재는 엔티티, 메타데이터 API와 실제 업로드를 제공하지 않는다.

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /job-postings/{jobPostingId}/attachments` | O | `jobPostingId: UUID` | 없음 | multipart `file`, `attachmentType` | `201 AttachmentResponse` | 400, 401, 404, 413, 415 |
| `GET /job-postings/{jobPostingId}/attachments` | O | `jobPostingId: UUID` | 없음 | 없음 | `200 AttachmentResponse[]` | 401, 404 |
| `GET /job-postings/{jobPostingId}/attachments/{attachmentId}` | O | 두 UUID | 없음 | 없음 | `200 AttachmentResponse` | 401, 404 |
| `GET /job-postings/{jobPostingId}/attachments/{attachmentId}/download` | O | 두 UUID | 없음 | 없음 | `200 binary` | 401, 404 |
| `DELETE /job-postings/{jobPostingId}/attachments/{attachmentId}` | O | 두 UUID | 없음 | 없음 | `204` | 401, 404 |

업로드의 `file`과 `attachmentType`은 필수다. 파일은 10MB 이하이며 PDF, DOCX, PNG, JPG, JPEG만 허용한다. 다운로드는 안전한 `Content-Disposition`을 반환한다.

메타데이터 성공:

```json
{
  "id": "487d4b49-8255-463c-a806-89f67b61bc32",
  "jobPostingId": "7dc6cff7-b93e-4666-a58c-90a36d1dc462",
  "attachmentType": "SCREENSHOT",
  "originalFileName": "posting.png",
  "mimeType": "image/png",
  "size": 345678,
  "uploadedAt": "2026-07-16T09:00:00Z"
}
```

응답 필드는 모두 필수이며 `storageKey`는 반환하지 않는다. URL의 `attachmentId`가 `jobPostingId`에 속하지 않으면 `404`다.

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
  "memo": "채용 사이트로 제출"
}
```

`jobPostingId`, `applicationYear`, `half`, `employmentType`, `status`는 필수다. `appliedAt`과 `memo`는 `null` 가능이며 `appliedAt`은 모든 상태에서 선택 입력이다. 시즌 값은 `appliedAt`에서 자동 계산하지 않는다. 같은 채용공고에 여러 지원 기록을 생성할 수 있다.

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

상세는 `id`, `jobPosting: { id, companyId, companyName, title, position }`, `applicationYear`, `half`, `employmentType`, `appliedAt`, `status`, `memo`, `createdAt`, `updatedAt`을 반환한다. 목록의 평면 `jobPostingId`, `companyId`, `companyName`, `jobPostingTitle`, `position` 대신 `jobPosting` 요약 객체를 사용한다. `appliedAt`과 `memo`는 `null` 가능이며 원문, 전형, 자기소개서와 파일은 포함하지 않는다. 수정 요청에서는 `jobPostingId`를 변경할 수 없고 위 가변 필드 중 하나 이상을 보내야 한다.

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
| `PATCH /applications/{applicationId}/cover-letter/questions/{questionId}` | O | 두 UUID | 없음 | `QuestionUpdateRequest` | `200 QuestionResponse` | 400, 401, 404, 409 |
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

`content`, `sequence`는 필수이며 `characterLimit`는 `null` 가능 양수다. 순서 중복은 `409`다.

답변 저장 요청:

```json
{ "content": "답변 내용", "status": "DRAFT" }
```

`content`, `status`는 필수다. `submittedAt`은 요청받지 않고 서버가 관리한다.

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
    "status": "DRAFT",
    "submittedAt": null,
    "updatedAt": "2026-07-16T09:00:00Z"
  }
}
```

`characterLimit`와 `answer`는 `null` 가능이다. 답변의 `submittedAt`은 `DRAFT`면 `null`이다. `DRAFT`→`SUBMITTED` 때 설정하고 제출 상태 내용 수정에는 유지하며 `SUBMITTED`→`DRAFT` 때 초기화한다. 문항당 현재 답변 하나만 유지한다.

## 11. 제출 파일 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `POST /applications/{applicationId}/files` | O | `applicationId: UUID` | 없음 | multipart `file`, `fileType` | `201 SubmissionFileResponse` | 400, 401, 404, 413, 415 |
| `GET /applications/{applicationId}/files` | O | `applicationId: UUID` | 없음 | 없음 | `200 SubmissionFileResponse[]` | 401, 404 |
| `GET /applications/{applicationId}/files/{fileId}` | O | 두 UUID | 없음 | 없음 | `200 SubmissionFileResponse` | 401, 404 |
| `GET /applications/{applicationId}/files/{fileId}/download` | O | 두 UUID | 없음 | 없음 | `200 binary` | 401, 404 |
| `DELETE /applications/{applicationId}/files/{fileId}` | O | 두 UUID | 없음 | 없음 | `204` | 401, 404 |

`file`, `fileType`은 필수다. 파일은 10MB 이하이며 PDF, DOCX, PNG, JPG, JPEG만 허용한다.

성공 응답:

```json
{
  "id": "4470be28-7c49-4737-b6b0-c9364777f5a8",
  "applicationId": "d82efb88-3b3a-4757-873b-423e893d40b8",
  "fileType": "RESUME",
  "originalFileName": "resume.pdf",
  "mimeType": "application/pdf",
  "size": 456789,
  "uploadedAt": "2026-07-16T09:00:00Z"
}
```

모든 필드는 필수이며 `storageKey`는 반환하지 않는다. URL의 파일 소속이 다르면 `404`다.

## 12. 대시보드 API

| 메서드·경로 | 인증 | Path | Query | Body | 성공 | 주요 오류 |
|---|---:|---|---|---|---|---|
| `GET /dashboard/summary` | O | 없음 | `year?`, `half?` | 없음 | `200 DashboardSummary` | 400, 401 |
| `GET /dashboard/deadlines` | O | 없음 | `from?`, `to?`, `limit?` | 없음 | `200 DeadlineItem[]` | 400, 401 |
| `GET /dashboard/upcoming-stages` | O | 없음 | `from?`, `to?`, `limit?` | 없음 | `200 UpcomingStageItem[]` | 400, 401 |

`year`는 4자리, `half`는 `ApplicationHalf`다. `from`, `to`는 ISO 8601 일시이며 `limit`은 양수다. 생략 시 사용할 임박·예정 기간과 최대 항목 수는 구현 전 확정한다.

통계 성공:

```json
{
  "filter": { "year": 2026, "half": "SECOND_HALF" },
  "totalApplications": 12,
  "plannedApplications": 1,
  "activeApplications": 7,
  "passedApplications": 1,
  "failedApplications": 2,
  "byStatus": {
    "PLANNED": 1,
    "APPLIED": 3,
    "IN_PROGRESS": 4,
    "PASSED": 1,
    "FAILED": 2,
    "WITHDRAWN": 1
  },
  "byPeriod": [
    { "year": 2026, "half": "SECOND_HALF", "count": 12 }
  ]
}
```

필터의 `year`, `half`는 각각 생략 시 `null`이다. `activeApplications`는 `APPLIED`와 `IN_PROGRESS`의 합이다. 기간 집계는 `appliedAt`이 아닌 사용자 지정 시즌을 사용한다. 상태별 0건도 포함한다.

마감 임박 항목:

```json
{
  "jobPostingId": "7dc6cff7-b93e-4666-a58c-90a36d1dc462",
  "applicationId": "d82efb88-3b3a-4757-873b-423e893d40b8",
  "companyName": "Apply Corp",
  "title": "2026 백엔드 개발자 채용",
  "position": "Backend Engineer",
  "recruitmentDeadlineAt": "2026-07-31T09:00:00Z"
}
```

`applicationId`는 아직 지원 기록이 연결되지 않았으면 `null` 가능이다. 마감 일시 오름차순이다.

예정 전형 항목:

```json
{
  "applicationId": "d82efb88-3b3a-4757-873b-423e893d40b8",
  "stageId": "931df180-772a-44c6-b4bd-ef82ee0a82d3",
  "companyName": "Apply Corp",
  "jobPostingTitle": "2026 백엔드 개발자 채용",
  "stageName": "1차 면접",
  "status": "PENDING",
  "scheduledAt": "2026-08-10T01:00:00Z"
}
```

모든 필드는 필수이며 예정 일시 오름차순이다.

## 13. 프론트엔드 연동 규칙

- 목록 화면은 Summary DTO, 상세 화면은 Detail DTO를 사용한다.
- 프론트엔드는 응답에 문서화되지 않은 Entity 필드를 기대하지 않는다.
- `null` 가능 필드는 화면에서 미입력 상태를 처리하고 빈 배열과 구분한다.
- 날짜·시간 문자열을 사용자 지역 시간대로 표시하되 원본 문자열을 암묵적으로 로컬 시간으로 해석하지 않는다.
- Mutation 성공 후 관련 목록과 상세 Query만 무효화한다.
- 파일 다운로드는 바이너리 응답과 `Content-Disposition`을 처리한다.
- API 오류의 `fieldErrors`는 폼에 연결하고 나머지 오류는 영역 또는 페이지 수준에 표시한다.

## 14. 구현 전 남은 확정 사항

- Spring Boot와 Node.js의 세부 버전
- 허용 확장자별 정확한 MIME 목록과 파일 내용 탐지 방식
- 실제 파일 저장소: 로컬 볼륨 또는 객체 저장소
- 각 목록 API에서 허용할 정렬 필드 전체 목록
- 자기소개서 글자 수 계산 기준
- 대시보드 마감 임박·예정 전형의 기본 조회 기간과 최대 항목 수
- CORS 허용 Origin과 개발·운영 API Base URL 정책
