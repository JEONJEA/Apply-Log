# ApplyLog

ApplyLog는 채용공고, 지원 기록, 전형 절차, 자기소개서와 제출 파일을 한곳에서 관리하는 취업 지원 관리 웹 서비스입니다. 

## 기술 스택

### Backend

- Java 21
- Spring Boot 3.5
- Spring Web, Spring Data JPA, Spring Validation, Spring Security OAuth2 Client, Spring Session, Apache Tika
- Spring Data Redis, MySQL
- Gradle, JUnit 5

### Frontend

- React, TypeScript, Vite
- React Router, TanStack Query, Axios
- React Hook Form, Zod
- Vitest, React Testing Library

### Local infrastructure

- Docker Compose
- MySQL 8.4
- Redis 7.4

## 저장소 구조

```text
apply-log/
├─ AGENTS.md
├─ README.md
├─ backend/
├─ frontend/
├─ docs/
├─ docker-compose.yml
├─ .env.example
└─ .gitignore
```

- `backend/`: Spring Boot API
- `frontend/`: React 웹 애플리케이션
- `docs/`: 요구사항, 도메인, API와 화면 설계

백엔드와 프론트엔드는 코드를 직접 공유하지 않고 `docs/api-spec.md`의 REST API 계약으로 연동합니다.

## 사전 설치

- JDK 21
- Node.js 22 이상과 npm
- Docker Desktop과 Docker Compose

Gradle은 별도 설치하지 않고 저장소의 Gradle Wrapper를 사용합니다.

## 환경변수

PowerShell에서 예시 파일을 복사한 뒤 실제 값을 변경합니다.

```powershell
copy .env.example .env
notepad .env
```

Google/Naver 실제 Client ID와 Secret은 저장소에 포함하지 않습니다. 발급과 callback 등록, 환경변수, 수동 검증은 [OAuth 설정 가이드](docs/oauth-setup.md)를 따릅니다.

기업·지원 기록 휴지통은 `TRASH_RETENTION_DAYS`(기본 30)와 `TRASH_PURGE_CRON`(기본 UTC 매일 03:00)으로 설정합니다. 운영 프로필은 `ddl-auto=validate`이므로 배포 전에 [V20260728__company_trash.sql](backend/schema/mysql/V20260728__company_trash.sql), [V20260731__social_oauth.sql](backend/schema/mysql/V20260731__social_oauth.sql), [V20260810__application_documents.sql](backend/schema/mysql/V20260810__application_documents.sql), [V20260811__application_trash_counts.sql](backend/schema/mysql/V20260811__application_trash_counts.sql)을 순서대로 한 번씩 적용해야 합니다. OAuth 마이그레이션은 현재 테스트 데이터만 존재한다는 전제에서 기존 사용자와 소유 데이터를 초기화하고 비밀번호 컬럼을 제거합니다. 애플리케이션을 중지하고 SQL을 적용한 뒤 기존 테스트 파일이 있던 `FILE_STORAGE_ROOT`도 별도로 비워야 하며, 적용 이력에 기록한 마이그레이션을 반복 실행하지 않습니다.

기존 지원 데이터를 문서형 페이지로 이관해야 하는 경우에는 데이터·파일 백업과 대상 점검을 마친 뒤에만 `APP_APPLICATION_DOCUMENT_BACKFILL_ON_STARTUP=true`으로 한 번 기동합니다. 이관은 기본 비활성이며, 성공 확인 후 설정을 즉시 `false`로 되돌립니다.

## MySQL과 Redis 실행

저장소 루트에서 실행합니다.

```powershell
docker compose config
docker compose up -d
docker compose ps
```

중지:

```powershell
docker compose down
```

데이터 볼륨까지 제거하면 데이터가 삭제되므로 필요한 경우에만 명시적으로 `docker compose down -v`를 실행합니다.

## 백엔드 실행

PowerShell에서 JDK 21 경로를 설정한 뒤 실행합니다.

기본 `local` 프로필은 실행 위치의 `.env`와 상위 디렉터리의 `.env`를 선택적으로 읽습니다. 실제 OAuth 로그인을 사용할 때만 `local,oauth` 프로필로 실행합니다. `oauth` 프로필은 실제 `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`이 없으면 시작하지 않습니다.

업로드 파일은 `FILE_STORAGE_ROOT`(기본 `./data/files`) 아래에 저장됩니다. 상대 경로는 백엔드 프로세스 실행 디렉터리를 기준으로 하므로 운영에서는 절대 경로를 권장합니다. 백엔드를 컨테이너로 실행할 때는 이 경로를 영속 볼륨에 마운트해야 하며, 현재 Compose는 MySQL·Redis만 실행하므로 호스트에서 실행하는 백엔드는 별도 볼륨 설정이 필요하지 않습니다.

```powershell
$env:JAVA_HOME="C:\Program Files\Java\jdk-21"
Set-Location backend
.\gradlew.bat bootRun --args='--spring.profiles.active=local,oauth'
```

헬스 체크:

```powershell
Invoke-RestMethod http://localhost:8080/api/v1/health
```

예상 응답:

```json
{
  "status": "UP"
}
```

헬스 체크, OAuth 진입·callback·일회용 code 교환과 재발급은 공개 API이며, 로그아웃·현재 사용자와 도메인 API는 JWT 인증이 필요합니다. 기존 이메일 회원가입과 비밀번호 로그인 API는 `404`입니다.

## 프론트엔드 실행

루트 `.env`를 준비한 뒤 새 PowerShell에서 실행합니다.

```powershell
Set-Location frontend
npm install
npm run dev
```

Vite 개발 서버는 `VITE_API_BASE_URL`을 Axios Base URL로, `VITE_OAUTH_BASE_URL`을 OAuth 진입 서버로 사용합니다. `/api` 요청은 `VITE_API_PROXY_TARGET`으로 프록시합니다.

ApplyLog 보호 세션은 기본 30분 동안 활동이 없으면 만료됩니다. 백엔드는 `AUTH_IDLE_TIMEOUT`(초 단위)을, 프론트엔드는 같은 값을 `VITE_AUTH_IDLE_TIMEOUT_SECONDS`에 설정합니다. 프론트엔드는 활동 경고와 화면 이동을 제공하고, 최종 만료와 Refresh Token 폐기는 백엔드 Redis가 담당합니다.

홈 화면에는 다음이 표시됩니다.

- ApplyLog
- 취업 지원 관리 서비스
- Backend 연결 상태: 확인 중 / 연결됨 / 연결 실패

## 테스트와 빌드

### Backend

```powershell
$env:JAVA_HOME="C:\Program Files\Java\jdk-21"
Set-Location backend
.\gradlew.bat test
.\gradlew.bat bootRun
.\gradlew.bat bootRun --args='--spring.profiles.active=local,oauth'
```

테스트 프로필은 외부 MySQL과 공급자 HTTP 호출 없이 H2 및 메모리 저장 대역을 사용합니다. 인증 테스트는 Google/Naver 응답 fixture, 자동 가입·재로그인, 일회용 code 소비·만료, 토큰 회전과 로그아웃을 검증합니다. 2026-07-31 로컬 환경에서 실제 Google·Naver 최초 로그인·자동 가입·ApplyLog 로그아웃·공급자 세션 재로그인과 기존 계정 재사용을 수동 검증했고, 검증용 3초 액세스 토큰으로 만료 후 자동 재발급·새로고침 인증 복구·Redis 회전·로그아웃 폐기도 확인한 뒤 정상 30분 설정으로 복구했습니다. 운영 HTTPS callback, 공급자 자체 로그아웃과 선택 프로필 거부 등은 별도 운영 준비 검증 대상입니다.

### Frontend

```powershell
Set-Location frontend
npm test
npm run build
```

## 현재 구현 범위

- Java 21·Gradle 기반 Spring Boot 프로젝트
- 환경변수 기반 MySQL, Redis, JWT, Google/Naver OAuth 설정
- User·SocialAccount와 `(provider, providerUserId)` 유일 식별, 같은 이메일 자동 병합 금지
- Google OIDC·Naver OAuth2 최초 로그인 자동 가입과 Redis TTL 일회용 code 교환
- JWT 발급·검증 필터, 재발급·로그아웃·현재 사용자 API
- Redis 리프레시 토큰 SHA-256 해시 저장, 사용자별 단일 토큰과 원자적 회전
- 공통 오류 응답과 Bean Validation 전역 처리 구조
- 공개 `GET /api/v1/health`
- React·TypeScript·Vite 프로젝트
- React Router와 TanStack Query Provider
- Google·Naver 전용 로그인과 OAuth callback, 이름·프로필 fallback을 제공하는 보호 홈 `/dashboard`
- 보호 화면 공통 내비게이션(홈, 기업, 지원 현황, 로그아웃)과 현재 메뉴 표시
- 공통 Axios 액세스 토큰 처리, 단일 재발급, 원 요청 1회 재시도
- 메모리 액세스 토큰과 `sessionStorage` 리프레시 토큰을 격리한 공통 저장 모듈
- 소셜 로그인·callback·보호 라우트·재발급·로그아웃 테스트
- 사용자 소유 Company CRUD, URL Query Parameter 기반 기업명 검색·초기화와 페이지네이션
- 사용자 소유 JobPosting CRUD, 기업·제목·직무·마감 기간 필터
- 모집 기간·HTTP(S) URL 검증과 채용공고 원본 텍스트 상세 보관
- `/companies`, `/companies/:companyId`, `/job-postings/:jobPostingId` 보호 화면
- 기업 목록·상세·채용공고 상세 사이의 명시적 이동 링크
- 기업 상세의 소유 지원 기록 요약과 지원 상세 이동 링크
- 기업·채용공고 폼, 삭제 확인, 기업 삭제 충돌과 원문 안전 표시
- 기업 삭제 영향도, 기업명 직접 확인, 기업 aggregate 일괄 휴지통 이동과 30일 보관
- `/trash` 사용자 휴지통, 삭제 그룹 전체 복구, 3일 이하 복구 기한 경고와 관련 Query·최근 본 기록 정리
- 삭제 행의 일반 API·대시보드·파일 다운로드/미리보기 차단과 만료 Scheduler의 파일 우선 영구 삭제·감사·실패 재시도
- 좁은 화면의 내비게이션·검색 폼 배치와 긴 기업명·공고명·원문 줄바꿈 기본 처리
- 사용자 소유 Application CRUD와 사용자 지정 연도·반기, 고용 형태, 실제 지원 시각, 전체 지원 상태와 메모 관리
- 연도·반기·기업명·직무·복수 상태·복수 고용 형태 URL 필터, 페이지네이션과 최근 수정 순 지원 목록
- 모집 기간·다음 예정 전형·최근 수정 시각을 함께 보는 지원 목록, 빠른 상태 필터·그룹 보기·목록 내 상태 변경과 일부 작성 기록의 미등록 표시
- 새 지원 기록을 강조한 내비게이션과 진행 중 지원·예정 전형·마감 공고·최근 수정 기록 중심의 홈 화면, 사용자 ID별 최소 정보 localStorage와 서버 소유권 재검증을 적용한 최근 본 기록
- `/applications`, `/applications/new`, `/applications/:applicationId` 보호 화면과 기업 변경 시 채용공고 선택 초기화
- 새 지원 화면의 모든 섹션 즉시 입력, 기업명만으로 최소 기록 생성, 저장 전 전형·자기소개서·제출 파일·채용공고 원본 파일 로컬 초안과 입력 항목만 순차 저장하는 통합 흐름
- 채용공고 캡처 Ctrl+V 붙여넣기와 소유권 검증된 이미지·PDF Blob 인라인 미리보기
- 지원 기본 정보 수정·상태 변경 확인·삭제와 연결 기업·채용공고 이동 링크
- 지원 기록이 연결된 채용공고 삭제의 `409 Conflict` 보호와 지원 삭제 후 공고 삭제 허용
- 사용자 소유 RecruitmentStage CRUD, 지원별 1 이상 순서와 `(applicationId, sequence)` 중복 `409` 검증
- 지원 상세의 순서 카드형 전형 섹션, 지역 날짜 표시, React Hook Form·Zod 등록·수정 폼과 삭제 확인
- `PENDING`, `IN_PROGRESS`, `PASSED`, `FAILED`, `SKIPPED` 한글 표시와 전체 지원 상태 독립 관리
- 지원 기록 삭제 시 JPA cascade·orphan removal을 통한 전형 단계 물리 삭제
- 사용자 소유 CoverLetterQuestion CRUD, 지원별 순서 중복 `409`, 문항 5,000자와 선택적 답변 제한 검증
- 문항당 현재 CoverLetterAnswer 하나의 upsert·삭제, `DRAFT`·`SUBMITTED`와 서버 관리 `submittedAt`
- Java `String.codePointCount`와 프론트엔드 `Array.from` 기반 Unicode 코드 포인트 글자 수 일치
- 지원 상세의 자기소개서 문항·답변 폼, 실시간 글자 수, 제출 상태 확인, 제출 시각과 삭제 영향 안내
- 지원 기록 → 문항 → 답변 JPA cascade·orphan removal 물리 삭제
- `FileStorage` 인터페이스와 `LocalFileStorage`, `FILE_STORAGE_ROOT` 기반 서버 생성 UUID 저장 경로
- Apache Tika 기반 확장자·요청 Content-Type·실제 MIME 검증, 20MB 제한과 실행·스크립트 형식 차단
- 사용자 소유 SubmissionFile 업로드·목록·상세·다운로드·유형/설명 수정·삭제 및 지원 삭제 시 실제 파일 정리
- 사용자 소유 JobPostingAttachment 기반 채용공고 원본 파일 업로드·목록·상세·다운로드·유형/설명 수정·삭제 및 공고 삭제 시 실제 파일 정리
- 공고 URL 아래에서 `originalContent`와 이미지·PDF 원본 파일을 묶은 `채용공고 원본` 카드와 텍스트·파일별 빈 상태
- 새 지원 기록·기업 상세의 채용공고 단독 생성·채용공고 상세 수정에서 동일한 `채용공고 원본` 편집 UI, 이미지·PDF 다중 선택, PNG·JPEG·WEBP 붙여넣기, 파일 설명과 로컬 미리보기
- 채용공고 단독 생성 후 반환 ID 기반 파일 업로드와 부분 실패 시 생성 공고·성공 파일 유지, 실패 파일만 재시도하는 중복 업로드 방지 흐름
- 채용공고 수정의 기존 원본 파일 정보 변경·삭제 예정·신규 추가, 취소 복원과 성공 후 공고·첨부 재조회
- 지원 상세 단일 전체 수정의 제출 파일·채용공고 원본 파일 로컬 대기열, 변경 항목만 순차 저장, 부분 실패 기준선과 중복 업로드 없는 재시도
- 명확한 원본 파일 추가·캡처 붙여넣기 버튼, 신규 PDF 로컬 미리보기, 전체 저장 성공 메시지 단일화와 사용자용 MIME·크기 숨김
- 전체 수정 중 PNG·JPEG·WEBP 캡처 붙여넣기, 신규 이미지·PDF 로컬 미리보기와 제거·취소·업로드 성공·화면 종료 시 Object URL 정리
- 공통 인증 Axios Blob 다운로드, Content-Disposition 파일명 처리와 Object URL 해제
- 사용자별 지원 요약·상태 현황·마감 임박 공고·예정 전형·최근 지원을 제공하는 대시보드
- 대시보드 요약 카드와 공고·전형·지원 상세 이동, 로딩·오류 재시도·빈 상태
- MySQL·Redis Docker Compose

## 다음 개발 단계

다음 단계는 대시보드 실사용 환경 검증과 운영 준비입니다. 파일 저장소는 MVP에서 로컬 파일시스템을 사용하며 운영 확장 시 `FileStorage` 구현을 S3 호환 객체 저장소로 교체할 수 있습니다.

현재 프론트엔드는 JSON 토큰 계약 때문에 액세스 토큰은 메모리, 리프레시 토큰은 현재 탭의 `sessionStorage`에 저장합니다. `sessionStorage`는 XSS에 노출될 수 있으므로 운영 보안 강화 단계에서 HttpOnly Secure Cookie 방식으로 변경해야 합니다.
