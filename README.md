# ApplyLog

ApplyLog는 채용공고, 지원 기록, 전형 절차, 자기소개서와 제출 파일을 한곳에서 관리하는 취업 지원 관리 웹 서비스입니다. 

## 기술 스택

### Backend

- Java 21
- Spring Boot 3.5
- Spring Web, Spring Data JPA, Spring Validation, Spring Security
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
.\gradlew.bat build
```

테스트 프로필은 외부 MySQL 없이 H2의 MySQL 호환 모드를 사용합니다. 인증 통합 테스트는 Redis 계약을 구현한 메모리 테스트 대역으로 사용자별 토큰 저장, 원자적 회전, 이전 토큰 재사용 거부와 로그아웃 무효화를 검증하므로 외부 Redis가 없어도 실행됩니다.

### Frontend

```powershell
Set-Location frontend
npm test
npm run build
```

## 현재 구현 범위

- Java 21·Gradle 기반 Spring Boot 프로젝트
- 환경변수 기반 MySQL, Redis, JWT 설정
- User Entity와 Repository, 이메일 정규화와 BCrypt 비밀번호 해시
- 회원가입·로그인·재발급·로그아웃·현재 사용자 API
- JWT 발급·검증 필터와 STATELESS Spring Security
- Redis 리프레시 토큰 SHA-256 해시 저장, 사용자별 단일 토큰과 원자적 회전
- 공통 오류 응답과 Bean Validation 전역 처리 구조
- 공개 `GET /api/v1/health`
- React·TypeScript·Vite 프로젝트
- React Router와 TanStack Query Provider
- 회원가입·로그인 화면과 인증 확인용 보호 `/dashboard`
- 공통 Axios 액세스 토큰 처리, 단일 재발급, 원 요청 1회 재시도
- 메모리 액세스 토큰과 `sessionStorage` 리프레시 토큰을 격리한 공통 저장 모듈
- 인증 폼·보호 라우트·재발급·로그아웃 테스트
- 사용자 소유 Company CRUD, 기업명 검색과 페이지네이션
- 사용자 소유 JobPosting CRUD, 기업·제목·직무·마감 기간 필터
- 모집 기간·HTTP(S) URL 검증과 채용공고 원문 상세 보관
- `/companies`, `/companies/:companyId`, `/job-postings/:jobPostingId` 보호 화면
- 기업·채용공고 폼, 삭제 확인, 기업 삭제 충돌과 원문 안전 표시
- 임시 홈, 헬스 체크 상태와 404 화면
- MySQL·Redis Docker Compose

지원 기록, 전형, 자기소개서, 제출 파일, 채용공고 첨부파일과 실제 대시보드 통계는 아직 구현하지 않았습니다.

## 다음 개발 단계

다음 단계는 지원 기록 모듈입니다. `JobPostingAttachment`는 이번 작업에 포함하지 않았으며 별도 파일 모듈에서 구현합니다.

현재 프론트엔드는 JSON 토큰 계약 때문에 액세스 토큰은 메모리, 리프레시 토큰은 현재 탭의 `sessionStorage`에 저장합니다. `sessionStorage`는 XSS에 노출될 수 있으므로 운영 보안 강화 단계에서 HttpOnly Secure Cookie 방식으로 변경해야 합니다.
