# ApplyLog 도메인 모델

## 1. 모델링 원칙

- 모든 업무 데이터는 최종적으로 한 명의 `User`에게 귀속된다.
- 하위 자원 조회 시 상위 자원의 사용자 소유권을 확인한다.
- 외부에 노출하는 식별자는 예측 가능성 완화를 위해 UUID 사용을 우선한다.
- 일반 업무 엔티티와 파일 메타데이터 엔티티는 `createdAt`, `updatedAt`을 가진다.
- 기업 aggregate는 30일 논리 삭제 후 영구 삭제하며, 그 밖의 명시적 개별 삭제는 기존 물리 삭제 정책을 유지한다.
- API의 오프셋 포함 일시는 UTC로 변환해 저장한다.
- Entity는 API에 직접 노출하지 않으며 요청·응답 DTO와 매핑한다.
- 프론트엔드는 이 도메인 모델이나 Entity 구조에 직접 의존하지 않고 `docs/api-spec.md`의 화면용 목록·상세 DTO에만 의존한다.

## 2. 관계 개요

```mermaid
erDiagram
    USER ||--o{ SOCIAL_ACCOUNT : authenticates
    USER ||--o{ COMPANY : owns
    USER ||--o{ JOB_POSTING : owns
    COMPANY ||--o{ JOB_POSTING : has
    JOB_POSTING ||--o{ JOB_POSTING_ATTACHMENT : archives
    USER ||--o{ APPLICATION : owns
    JOB_POSTING ||--o{ APPLICATION : receives
    APPLICATION ||--o{ RECRUITMENT_STAGE : has
    APPLICATION ||--o{ COVER_LETTER_QUESTION : has
    COVER_LETTER_QUESTION ||--o| COVER_LETTER_ANSWER : has
    APPLICATION ||--o{ SUBMISSION_FILE : has
    USER ||--o{ TRASH_DELETION_GROUP : owns
    TRASH_DELETION_GROUP ||--|| COMPANY : groups
    USER ||--o{ INQUIRY : writes
    INQUIRY ||--o{ INQUIRY_MESSAGE : contains
    USER ||--o{ INQUIRY_MESSAGE : sends
```

`JobPosting`과 `Application`에도 `userId`를 둔다. 상위 관계만 따라가도 소유자를 알 수 있지만, 사용자 범위 쿼리와 권한 검사를 단순하고 명시적으로 유지하기 위한 의도적인 중복이다. 저장 시 연관 자원들의 소유자가 동일한지 Service에서 검증한다.

## 3. 핵심 엔티티

### 3.1 User

서비스 사용자를 나타낸다. 공급자 인증 식별자는 별도 `SocialAccount`에 둔다.

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| email | String | X | 공급자가 제공한 연락 이메일, 식별자로 사용하지 않음 |
| name | String | O | 표시 이름, 누락 시 `Google 사용자` 또는 `네이버 사용자` |
| profileImageUrl | String | X | 공급자가 제공한 프로필 이미지 URL |
| role | UserRole | O | MVP 기본값 `USER` |
| createdAt | Instant | O | 생성 시각 |
| updatedAt | Instant | O | 수정 시각 |

관계: `SocialAccount`, `Company`, `JobPosting`, `Application`과 각각 1:N이다.

### 3.1.1 SocialAccount

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| userId | UUID | O | FK → User |
| provider | SocialProvider | O | `GOOGLE`, `NAVER` |
| providerUserId | String | O | Google `sub` 또는 Naver `id` |
| providerEmail | String | X | 최근 공급자 이메일 |
| lastLoginAt | Instant | O | 최근 로그인 시각 |
| createdAt | Instant | O | 생성 시각 |
| updatedAt | Instant | O | 수정 시각 |

`(provider, providerUserId)`는 유일하다. 같은 이메일이어도 공급자가 다르면 별도 `User`를 생성하며 자동 병합하지 않는다. 최초 `User`와 `SocialAccount` 생성은 한 트랜잭션으로 처리하고 unique 제약으로 동시 최초 로그인의 중복 생성을 막는다. Client Secret과 공급자 Access Token·ID Token은 저장하지 않는다.

### 3.2 Company

사용자가 관리하는 기업 정보다. MVP에서는 사용자별 기업 데이터로 관리하므로 서로 다른 사용자가 같은 이름의 기업을 각각 등록할 수 있다.

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| userId | UUID | O | FK → User, 소유자 |
| name | String | O | 공백 제거 후 비어 있을 수 없음 |
| memo | Text | X | 사용자 메모 |
| createdAt | Instant | O | 생성 시각 |
| updatedAt | Instant | O | 수정 시각 |

관계: `User`와 N:1, `JobPosting`과 1:N이다. `(userId, name)` 중복 허용 여부는 구현 시 단순화를 위해 허용하되 검색으로 기존 기업 선택을 유도한다.

### 3.3 JobPosting

기업의 채용공고와 모집 기간을 나타낸다.

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| userId | UUID | O | FK → User, 소유자 |
| companyId | UUID | O | FK → Company |
| title | String | X | 공고명 |
| position | String | X | 지원 직무 |
| recruitmentStartAt | Instant | X | 모집 시작 일시 |
| recruitmentDeadlineAt | Instant | X | 모집 마감 일시 |
| sourceUrl | String | X | 원문 URL |
| originalContent | Text | X | 채용공고 원본 텍스트, 권한 보호 대상. 빈 값은 `null` |
| createdAt | Instant | O | 생성 시각 |
| updatedAt | Instant | O | 수정 시각 |

규칙: 시작과 마감 일시가 모두 있으면 시작 일시는 마감 일시보다 늦을 수 없다. 통합 초안 저장을 위해 기업만 연결하고 공고 세부 필드를 비운 레코드를 허용한다. 연결하는 `Company.userId`와 `JobPosting.userId`는 같아야 한다.

### 3.4 JobPostingAttachment

외부 채용공고가 삭제되거나 변경된 뒤에도 원본을 확인할 수 있도록 보관하는 채용공고 원본 파일 메타데이터다. 캡처 이미지 또는 PDF의 실제 바이트는 파일 저장소에 두며, `SubmissionFile`과 동일한 저장·검증·권한 규칙을 적용한다. 다만 `SubmissionFile`은 사용자가 기업에 제출한 문서이고, `JobPostingAttachment`는 기업 채용공고의 보관본이므로 서로 다른 엔티티와 API로 관리한다. UI에서는 `JobPosting.originalContent`와 함께 상위 개념인 `채용공고 원본`으로 묶는다.

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| jobPostingId | UUID | X | FK → JobPosting, 기업·공고 미정 시 null |
| temporaryTitle | String | X | 공고 미정 임시 기록 제목, 최대 255자 |
| attachmentType | JobPostingAttachmentType | O | 채용공고 첨부 유형 |
| originalFileName | String | O | 표시용으로 정규화한 원본명 |
| storageKey | String | O | 서버 생성 키, 유일, 외부 응답 노출 금지 |
| contentType | String | O | 검증된 MIME 유형 |
| fileSize | Long | O | 바이트 단위, 1 이상 20MB 이하 |
| description | String(1000) | X | 사용자 설명 |
| createdAt | Instant | O | 업로드 완료 시각 |
| updatedAt | Instant | O | 메타데이터 수정 시각 |

규칙: 업로드, 조회, 다운로드, 수정, 삭제 전에 채용공고 소유권과 URL의 부모-자식 관계를 확인한다. 유형은 `SCREENSHOT`, `PDF`, `TEXT`, `OTHER`이고 동일 유형을 여러 개 등록할 수 있다. 허용 확장자는 PDF, PNG, JPG, JPEG, WEBP, TXT다. 파일 바이트 교체는 지원하지 않고 유형과 설명만 수정한다.

### 3.5 Application

사용자의 지원 기록과 문서 페이지 메타데이터다. 기존 채용공고 연결은 호환성과 대시보드 집계를 위해 선택적으로 유지한다.

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| userId | UUID | O | FK → User, 소유자 |
| jobPostingId | UUID | X | FK → JobPosting, 문서형 빈 페이지에서는 null |
| temporaryTitle | String(255) | X | 기존 임시 기록 제목 또는 문서 생성 호환용 제목 |
| pageTitle | String(255) | X | 문서 페이지 제목 |
| companyNameSnapshot | String(200) | X | 연결 공고가 없을 때 목록 검색·표시용 기업명 스냅샷 |
| positionSnapshot | String(200) | X | 연결 공고가 없을 때 목록 검색·표시용 직무 스냅샷 |
| applicationYear | Integer | X | 사용자가 지정하는 채용 시즌 연도, 입력 시 4자리 |
| half | ApplicationHalf | X | 사용자가 지정하는 시즌 반기 |
| appliedAt | Instant | X | 실제 지원 일시, 모든 지원 상태에서 선택 입력 |
| employmentType | EmploymentType | X | 고용 형태 |
| status | ApplicationStatus | X | 지원 상태 |
| memo | Text | X | 사용자 메모 |
| createdAt | Instant | O | 생성 시각 |
| updatedAt | Instant | O | 수정 시각 |

규칙: `jobPostingId`, `temporaryTitle`, `pageTitle`은 모두 선택이며 제목이 비어 있으면 `pageTitle="제목 없음"`으로 저장한다. 지원 정보 필드는 모두 선택 입력이며 `applicationYear`와 `half`는 `appliedAt`에서 자동 계산하지 않는다. 공고가 연결되면 `JobPosting.userId`와 `Application.userId`는 같아야 한다. 문서형 페이지의 기업명·직무는 `companyNameSnapshot`·`positionSnapshot`으로 목록 검색과 기업별 그룹에 사용한다.

### 3.6 ApplicationDocument

지원 기록과 1:1로 연결되는 문서 본문이다. `schemaVersion`과 `revision`을 함께 저장하며 본문은 서버에서 검증하는 JSON 블록이다. `sections`에는 `COMPANY_NAME`, `COMPANY_INFO`, `APPLICATION_PERIOD`, `RECRUITMENT_STAGE`, `COVER_LETTER`, `JOB_POSTING`, `SUBMISSION` 배열이 항상 존재한다. 이미지·파일 블록은 `ApplicationAsset.id`만 참조한다.

### 3.7 ApplicationAsset

지원 페이지에 붙여넣거나 드롭한 실제 파일의 메타데이터다. `purpose`는 `INLINE_IMAGE`, `ATTACHMENT`, `SUBMISSION`이며 실제 바이트는 서버 생성 저장 키로 파일 저장소에 보관한다. 지원 기록과 Asset의 소유자는 항상 일치해야 하고 API 응답에는 저장 키를 노출하지 않는다. 지원 기록 삭제 시 즉시 물리 삭제하지 않고 관련 문서·Asset·제출 파일과 함께 지원 기록 휴지통 그룹으로 이동하며, 보관 기간 만료 시 실제 파일과 메타데이터를 함께 영구 삭제한다.

### 3.8 RecruitmentStage

지원 과정의 개별 전형 단계를 나타낸다. 단계 종류를 고정하지 않고 사용자가 `name`으로 표현한다.

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| applicationId | UUID | O | FK → Application |
| name | String(255) | O | 예: 서류, 코딩 테스트, 1차 면접 |
| sequence | Integer | O | 1 이상의 진행 순서 |
| scheduledAt | Instant | X | 예정 일시 |
| completedAt | Instant | X | 완료 일시 |
| status | StageStatus | O | 단계 상태 |
| memo | Text | X | 사용자 메모 |
| createdAt | Instant | O | 생성 시각 |
| updatedAt | Instant | O | 수정 시각 |

규칙: `name`은 앞뒤 공백을 제거한 뒤 비어 있지 않아야 하고 `sequence`는 1 이상이다. `(applicationId, sequence)`는 유일하며 단계 삭제 후 남은 순서를 자동 재정렬하지 않는다. `completedAt`은 `scheduledAt` 이전일 수도 있으므로 MVP에서는 둘 사이의 순서를 강제하지 않는다. `Application.status`는 전체 지원의 상위 상태이고 `RecruitmentStage.status`는 개별 단계의 상세 상태다. MVP에서는 두 상태를 자동으로 동기화하지 않으며 사용자가 각각 변경한다.

### 3.9 CoverLetterQuestion

지원 기록에 포함된 자기소개서 문항이다.

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| applicationId | UUID | O | FK → Application |
| content | Text | O | 앞뒤 공백 제거 후 비어 있지 않은 문항 내용, 최대 5,000 Unicode 코드 포인트 |
| sequence | Integer | O | 1 이상의 표시 순서 |
| characterLimit | Integer | X | 1 이상 20,000 이하인 답변 글자 수 제한 |
| createdAt | Instant | O | 생성 시각 |
| updatedAt | Instant | O | 수정 시각 |

규칙: `(applicationId, sequence)`는 유일하다. 문항 삭제 후 남은 순서를 자동 재정렬하지 않으며, 같은 순서는 다른 지원 기록에서 사용할 수 있다.

### 3.10 CoverLetterAnswer

자기소개서 문항의 현재 답변이다.

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| questionId | UUID | O | FK → CoverLetterQuestion, 유일 |
| content | Text | O | 공백·줄바꿈을 보존하는 답변 원문, 최대 20,000 Unicode 코드 포인트 |
| status | CoverLetterAnswerStatus | O | `DRAFT` 또는 `SUBMITTED` |
| submittedAt | Instant | X | 현재 답변이 제출 상태가 된 시각 |
| createdAt | Instant | O | 생성 시각 |
| updatedAt | Instant | O | 수정 시각 |

관계: `CoverLetterQuestion`과 선택적 1:1이며 한 문항당 현재 답변 하나만 유지한다. 답변은 공통 20,000자 제한만 강제하고 연결된 문항의 `characterLimit`는 초과 가능한 권장값으로 사용한다. `DRAFT`이면 `submittedAt`은 `null`이고, `DRAFT`에서 `SUBMITTED`로 바뀔 때 서버가 현재 시각을 기록한다. `SUBMITTED` 상태에서 내용만 수정하면 기존 `submittedAt`을 유지하며, 다시 `DRAFT`로 바꾸면 `submittedAt`을 `null`로 초기화한다. 이후 다시 `SUBMITTED`로 바꾸면 새 시각을 기록한다. 버전 이력은 MVP 범위가 아니며 추후 확장 기능이다.

글자 수는 Java `String.codePointCount(0, content.length())`로 계산하고 API의 `characterCount`로 반환한다. 프론트엔드는 동등한 `Array.from(content).length`를 사용한다. 공백과 줄바꿈도 글자 수에 포함한다.

### 3.11 SubmissionFile

지원 당시 제출한 파일의 메타데이터다. 실제 파일 바이트는 파일 저장소에 두고 데이터베이스에는 메타데이터와 서버 생성 저장 키만 둔다.

| 필드 | 타입 예시 | 필수 | 제약/설명 |
|---|---|---:|---|
| id | UUID | O | PK |
| applicationId | UUID | O | FK → Application |
| fileType | SubmissionFileType | O | 제출 파일 유형 |
| originalFileName | String | O | 표시용으로 정규화한 원본명 |
| storageKey | String | O | 서버 생성 키, 유일, 외부 응답 노출 금지 |
| contentType | String | O | 검증된 MIME 유형 |
| fileSize | Long | O | 바이트 단위, 1 이상 20MB 이하 |
| description | String(1000) | X | 사용자 설명 |
| createdAt | Instant | O | 업로드 완료 시각 |
| updatedAt | Instant | O | 메타데이터 수정 시각 |

규칙: 업로드, 조회, 다운로드, 수정, 삭제 전에 지원 기록 소유권과 URL의 부모-자식 관계를 확인한다. 허용 확장자는 PDF, DOC, DOCX, HWP, HWPX, PPT, PPTX, XLS, XLSX, TXT, PNG, JPG, JPEG다. 동일 유형을 여러 개 등록할 수 있고 파일 바이트 교체 없이 유형과 설명만 수정한다. 요청 Content-Type·확장자·Apache Tika 탐지 결과를 대조하며 HWP/HWPX의 OLE·ZIP 컨테이너 MIME만 예외로 허용한다.

공통 저장 규칙: 실제 파일은 `FILE_STORAGE_ROOT` 아래 `users/{userId}/applications/{applicationId}/submissions/{fileId}` 또는 `users/{userId}/job-postings/{jobPostingId}/attachments/{fileId}`에 저장한다. 원본 파일명은 경로에 사용하지 않는다. 저장소 저장 후 DB를 기록하며 DB 실패 시 파일을 보상 삭제한다. 실제 파일 삭제 실패는 단일 자원과 부모 삭제를 모두 중단하고, 실제 파일이 이미 없으면 경고 로그 후 메타데이터를 정리한다.

### 3.12 Inquiry와 InquiryMessage

`Inquiry`는 사용자가 서비스에 등록한 문의의 원문과 현재 처리 상태를 저장한다. `InquiryMessage`는 사용자 또는 관리자가 문의에 남긴 대화 메시지다.

| 엔티티 | 주요 필드 | 설명 |
|---|---|---|
| Inquiry | `id`, `userId`, `title`, `content`, `status`, `adminAnswer`, `answeredBy`, `answeredAt`, `createdAt`, `updatedAt` | 문의 원문과 최신 관리자 답변 |
| InquiryMessage | `id`, `inquiryId`, `senderUserId`, `senderRole`, `content`, `createdAt` | 대화형 메시지 이력 |

문의 생성은 `RECEIVED`와 첫 `USER` 메시지를 하나의 트랜잭션으로 만든다. 사용자 메시지는 모든 상태에서 허용하고 문의를 `RECEIVED`로 전환한다. 관리자 메시지는 `ADMIN`으로 저장하고 최신 답변·답변자·답변 시각을 갱신한 뒤 `ANSWERED`로 전환한다. 관리자 상태 변경 API는 네 가지 상태를 모두 직접 지정할 수 있다. 단, `RESOLVED` 문의에 관리자 메시지를 보내려면 먼저 `IN_PROGRESS`로 변경해야 한다. 모든 조회와 변경은 사용자 소유권 또는 `ADMIN` 권한을 확인한다.

## 4. 열거형

### 4.1 TrashDeletionGroup과 논리 삭제 필드

`TrashDeletionGroup`은 기업 또는 지원 기록 aggregate의 삭제·복구·영구 삭제 감사 단위다. `id`, `userId`, `rootType=(COMPANY|APPLICATION)`, `rootId`, `rootName`, `deletedAt`, `purgeAt`, `status`, 하위 자원별 개수, `lastError`, 생성·수정 시각을 저장한다. 상태는 `TRASHED`, `RESTORED`, `PURGE_PENDING`, `PURGED`, `PURGE_FAILED`다.

`Company`, `JobPosting`, `Application`, `ApplicationDocument`, `ApplicationAsset`, `RecruitmentStage`, `CoverLetterQuestion`, `CoverLetterAnswer`, `SubmissionFile`, `JobPostingAttachment`는 nullable `deletedAt`, `deletionGroupId`, `purgeAt`을 공통으로 가진다. 활성 데이터는 세 값이 모두 `null`이며, 기업 또는 지원 기록을 휴지통으로 이동할 때 같은 UUID와 시각을 한 트랜잭션에서 기록한다. 별도 복사 테이블은 사용하지 않는다.

| 열거형 | 값 |
|---|---|
| UserRole | `USER`, `ADMIN` |
| SocialProvider | `GOOGLE`, `NAVER` |
| ApplicationHalf | `FIRST_HALF`, `SECOND_HALF` |
| EmploymentType | `FULL_TIME`, `INTERN`, `CONTRACT`, `PART_TIME`, `OTHER` |
| ApplicationStatus | `PLANNED`, `APPLIED`, `IN_PROGRESS`, `PASSED`, `FAILED`, `WITHDRAWN` |
| StageStatus | `PENDING`, `IN_PROGRESS`, `PASSED`, `FAILED`, `SKIPPED` |
| CoverLetterAnswerStatus | `DRAFT`, `SUBMITTED` |
| SubmissionFileType | `RESUME`, `COVER_LETTER`, `PORTFOLIO`, `CAREER_DESCRIPTION`, `CERTIFICATE`, `OTHER` |
| JobPostingAttachmentType | `SCREENSHOT`, `PDF`, `TEXT`, `OTHER` |

## 5. 삭제 및 참조 정책

- 사용자는 MVP에서 직접 삭제하지 않는다.
- 확인형 `POST /companies/{companyId}/trash`는 `Company`와 모든 하위 행을 동일 삭제 그룹으로 논리 삭제한다. 기존 `DELETE`는 하위 공고가 없는 기업에 한해 호환용 논리 삭제로 동작하며, 하위 공고가 있으면 확인형 API 사용을 요구하는 `409`를 반환한다.
- Hibernate SQL 제한 `deleted_at is null`을 삭제 대상 엔티티에 적용해 일반 JPA 조회, 연관 조회, 대시보드 집계와 파일 API에서 휴지통 행을 일괄 제외한다.
- 복구는 삭제 그룹 잠금, 상태·기한·행 개수·파일 존재 검증 후 모든 테이블의 삭제 필드를 함께 초기화한다. 일부만 복구하지 않는다.
- 자동 영구 삭제는 그룹 행을 잠그고 `PURGE_PENDING`으로 전환한 후 파일을 삭제하고 `CoverLetterAnswer` → `CoverLetterQuestion` → `RecruitmentStage` → `SubmissionFile` → `Application` → `JobPostingAttachment` → `JobPosting` → `Company` 순으로 물리 삭제한다. 성공한 그룹 감사 행은 `PURGED`로 유지하고 실패는 `PURGE_FAILED`로 재시도한다.
- `JobPosting`에 같은 사용자의 지원 기록이 남아 있으면 삭제를 `409 Conflict`로 거부한다. 지원 기록이 없으면 연결된 `JobPostingAttachment` 실제 파일과 메타데이터를 먼저 삭제한 뒤 공고를 물리 삭제한다.
- `Application`은 하위 자원의 aggregate root다. `RecruitmentStage`, `CoverLetterQuestion`과 답변은 JPA 연쇄 삭제하고, `SubmissionFile`은 실제 파일과 메타데이터를 먼저 정리한 뒤 지원 기록을 삭제한다.
- `CoverLetterQuestion` 삭제 시 연결된 `CoverLetterAnswer`를 함께 삭제한다.
- 참조 충돌은 `409 Conflict`로 응답한다.

## 6. 주요 인덱스

- `User(email)` unique
- `Company(userId, name)`
- `JobPosting(userId, companyId)`, `JobPosting(userId, recruitmentDeadlineAt)`
- `JobPostingAttachment(jobPostingId, createdAt)`, `JobPostingAttachment(storageKey)` unique
- `Application(userId, applicationYear, half, status)`, `Application(userId, employmentType)`
- `RecruitmentStage(applicationId, sequence)` unique
- `CoverLetterQuestion(applicationId, sequence)` unique
- `CoverLetterAnswer(questionId)` unique
- `SubmissionFile(applicationId, createdAt)`, `SubmissionFile(storageKey)` unique

## 7. 화면 조회 모델과의 경계

- 지원 목록은 `Application` 전체 그래프가 아니라 기업명, 공고명, 직무, 시즌, 고용 형태, 전체 상태와 수정 시각을 조합한 요약 DTO를 사용한다.
- 지원 상세는 기본 지원 정보와 채용공고 요약을 반환하고 전형, 자기소개서, 제출 파일은 하위 API에서 별도로 조회한다.
- 대시보드 통계는 별도 Entity가 아니라 사용자 범위 `Application` 집계 결과다.
- 마감 임박 공고는 `JobPosting.recruitmentDeadlineAt`, 예정 전형은 `RecruitmentStage.scheduledAt`을 기준으로 한 읽기 전용 조회 모델이다.
- 대시보드 상태 집계는 모든 상태의 0건을 보완하고 `APPLIED`와 `IN_PROGRESS`를 진행 중 합계로 계산한다.
- 마감 공고, 예정 전형과 최근 지원은 각각 최대 5개이며 공고의 지원 존재 여부는 같은 집계 조회에서 계산한다.
- 현재 시각 경계는 주입된 UTC `Clock`을 사용해 테스트할 수 있고 조회 모델은 도메인 상태를 변경하지 않는다.
- `Application.status`와 `RecruitmentStage.status`는 화면에서도 별도 입력과 표시를 사용하며 조회 모델에서 자동으로 합성하거나 동기화하지 않는다.
- 채용공고 보관 파일은 `JobPostingAttachment`, 기업 제출 문서는 `SubmissionFile` 응답 모델로 구분하고 내부 `storageKey`는 어느 화면에도 노출하지 않는다.
- 통합 지원 화면은 새로운 Aggregate가 아니라 기존 `Company` → `JobPosting` → `Application` 생성 후 하위 자원을 추가하는 UI 조정 계층이다.
- `JobPostingAttachment` 이미지·PDF 미리보기는 다운로드와 동일한 소유권 경계를 사용하며 저장 경로를 노출하지 않는다.
