# ApplyLog

ApplyLog는 채용공고, 지원 기록, 전형 절차, 자기소개서와 제출 파일을 한곳에서 관리하는 취업 지원 관리 웹 서비스입니다. 

## 기술 스택

### Backend

- Java 21
- Spring Boot 3.5
- Spring Web, Spring Data JPA, Spring Validation, Spring Security, Apache Tika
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

기업 휴지통은 `TRASH_RETENTION_DAYS`(기본 30)와 `TRASH_PURGE_CRON`(기본 UTC 매일 03:00)으로 설정합니다. 운영 프로필은 `ddl-auto=validate`이므로 배포 전에 [V20260728__company_trash.sql](backend/schema/mysql/V20260728__company_trash.sql)을 적용해야 합니다. 로컬 프로필은 Hibernate update가 개발 스키마를 보정합니다.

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

기본 `local` 프로필은 실행 위치의 `.env`와 상위 디렉터리의 `.env`를 선택적으로 읽습니다. 따라서 저장소 루트의 `.env`를 준비하면 `backend/`에서 실행하는 `bootRun`에도 MySQL, Redis, JWT 설정이 적용됩니다. 배포 환경에서는 파일 대신 기존 환경 변수를 사용할 수 있습니다.

업로드 파일은 `FILE_STORAGE_ROOT`(기본 `./data/files`) 아래에 저장됩니다. 상대 경로는 백엔드 프로세스 실행 디렉터리를 기준으로 하므로 운영에서는 절대 경로를 권장합니다. 백엔드를 컨테이너로 실행할 때는 이 경로를 영속 볼륨에 마운트해야 하며, 현재 Compose는 MySQL·Redis만 실행하므로 호스트에서 실행하는 백엔드는 별도 볼륨 설정이 필요하지 않습니다.

```powershell
$env:JAVA_HOME="C:\Program Files\Java\jdk-21"
Set-Location backend
.\gradlew.bat bootRun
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

헬스 체크와 회원가입·로그인·재발급은 공개 API이며, 로그아웃·현재 사용자와 그 외 향후 API는 JWT 인증이 필요합니다.

## 프론트엔드 실행

루트 `.env`를 준비한 뒤 새 PowerShell에서 실행합니다.

```powershell
Set-Location frontend
npm install
npm run dev
```

Vite 개발 서버는 `VITE_API_BASE_URL`을 Axios Base URL로 사용합니다. `/api` 요청은 `VITE_API_PROXY_TARGET`으로 프록시하므로 프론트엔드 코드에 localhost 주소를 하드코딩하지 않습니다.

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
```

테스트 프로필은 외부 MySQL 없이 H2의 MySQL 호환 모드를 사용합니다. 인증 통합 테스트는 Redis 계약을 구현한 메모리 테스트 대역으로 사용자별 토큰 저장, 원자적 회전, 이전 토큰 재사용 거부와 로그아웃 무효화를 검증합니다. 파일 통합 테스트는 운영 저장소와 같은 `LocalFileStorage`를 OS 임시 디렉터리에 연결해 실제 바이트 생성·다운로드·삭제와 부모 삭제 정리를 검증합니다.

### Frontend

```powershell
Set-Location frontend
npm test
npm run build
```

## 현재 구현 범위

- Java 21·Gradle 기반 Spring Boot 프로젝트
- 환경변수 기반 MySQL, Redis, JWT 설정
- User Entity와 Repository, 점으로 구분된 도메인을 요구하는 이메일 검증·소문자 정규화와 BCrypt 비밀번호 해시
- 회원가입·로그인·재발급·로그아웃·현재 사용자 API
- JWT 발급·검증 필터와 STATELESS Spring Security
- Redis 리프레시 토큰 SHA-256 해시 저장, 사용자별 단일 토큰과 원자적 회전
- 공통 오류 응답과 Bean Validation 전역 처리 구조
- 공개 `GET /api/v1/health`
- React·TypeScript·Vite 프로젝트
- React Router와 TanStack Query Provider
- 회원가입·로그인 화면과 사용자 이메일·기업 바로가기를 제공하는 임시 보호 홈 `/dashboard`
- 보호 화면 공통 내비게이션(홈, 기업, 지원 현황, 로그아웃)과 현재 메뉴 표시
- 공통 Axios 액세스 토큰 처리, 단일 재발급, 원 요청 1회 재시도
- 메모리 액세스 토큰과 `sessionStorage` 리프레시 토큰을 격리한 공통 저장 모듈
- 인증 폼·보호 라우트·재발급·로그아웃 테스트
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
