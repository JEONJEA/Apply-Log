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

헬스 체크만 인증 없이 접근할 수 있고, 그 외 요청은 현재 최소 보안 설정에서 거부됩니다.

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

테스트 프로필은 외부 MySQL 없이 H2의 MySQL 호환 모드로 애플리케이션 컨텍스트와 헬스 체크를 검증합니다.

### Frontend

```powershell
Set-Location frontend
npm test
npm run build
```

## 현재 구현 범위

- Java 21·Gradle 기반 Spring Boot 프로젝트
- 환경변수 기반 MySQL, Redis, JWT 설정 뼈대
- JPA 기본 설정
- 공통 오류 응답과 Bean Validation 전역 처리 구조
- 공개 `GET /api/v1/health`
- 최소 Spring Security와 CORS 확장 구조
- React·TypeScript·Vite 프로젝트
- React Router와 TanStack Query Provider
- 공통 Axios 인스턴스와 Vite 개발 프록시
- 임시 홈, 헬스 체크 상태, 404 화면
- 백엔드·프론트엔드 기본 테스트
- MySQL·Redis Docker Compose

아직 회원, 인증, 기업, 채용공고, 지원, 전형, 자기소개서, 파일과 대시보드 도메인 기능은 구현하지 않았습니다.

## 다음 개발 단계

다음 단계는 인증 모듈입니다.

- 백엔드 User Entity와 Repository
- 회원가입과 비밀번호 해시
- 로그인과 JWT 액세스·리프레시 토큰 발급
- Redis 리프레시 토큰 저장·무효화
- Spring Security JWT 필터
- 프론트엔드 로그인·회원가입 화면
- 인증 상태, 보호 라우트, 로그아웃과 만료 처리
- 백엔드·프론트엔드 인증 흐름 통합 테스트

토큰 브라우저 전달·저장 방식과 리프레시 토큰 회전 정책은 인증 구현 전에 확정해야 합니다.
