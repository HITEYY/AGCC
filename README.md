# Antigravity Auth - Claude Code Plugin

Claude Code에서 **Claude**와 **Gemini** 모델을 모두 사용할 수 있게 해주는 인증 플러그인입니다.

## 기능

- **멀티 모델 지원**: Claude (Anthropic)와 Gemini (Google) API를 하나의 게이트웨이로 통합
- **통합 인증**: JWT 기반의 안전한 인증 시스템
- **API 호환성**: Claude API 형식을 유지하면서 Gemini 모델도 사용 가능
- **Claude Code 통합**: 환경 변수 설정만으로 쉬운 연동

## 빠른 시작

### 1. 설치

```bash
git clone https://github.com/HITEYY/AGCC.git
cd AGCC
npm install
```

### 2. 설정

```bash
# 설정 마법사 실행
npm run setup

# 또는 수동 설정
cp .env.example .env
# .env 파일을 편집하여 API 키 입력
```

### 3. 서버 시작

```bash
npm start
```

### 4. 사용자 등록

```bash
curl -X POST http://localhost:8081/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"your-password"}'
```

### 5. Claude Code 설정

```bash
# 응답에서 받은 accessToken을 사용
export ANTHROPIC_BASE_URL=http://localhost:8080
export ANTHROPIC_API_KEY=<accessToken>

# Claude Code 실행
claude
```

## 환경 변수

| 변수 | 설명 | 기본값 |
|------|------|--------|
| `GATEWAY_PORT` | LLM 게이트웨이 포트 | 8080 |
| `AUTH_PORT` | 인증 서버 포트 | 8081 |
| `ANTIGRAVITY_JWT_SECRET` | JWT 서명 키 | 자동 생성 |
| `ANTHROPIC_API_KEY` | Anthropic API 키 | - |
| `GOOGLE_API_KEY` | Google Gemini API 키 | - |
| `DEFAULT_PROVIDER` | 기본 제공자 | claude |

## API 엔드포인트

### 인증 서버 (기본: :8081)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| POST | `/auth/register` | 신규 사용자 등록 |
| POST | `/auth/login` | 로그인 및 토큰 발급 |
| POST | `/auth/refresh` | 토큰 갱신 |
| GET | `/auth/me` | 현재 사용자 정보 |
| POST | `/auth/logout` | 로그아웃 |
| POST | `/auth/api-key` | Claude Code용 API 키 생성 |

### LLM 게이트웨이 (기본: :8080)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/health` | 상태 확인 |
| GET | `/v1/models` | 사용 가능한 모델 목록 |
| POST | `/v1/messages` | 채팅 완성 (Claude API 호환) |

## 지원 모델

### Claude 모델

- `claude-opus-4-5-20251101` - Claude Opus 4.5 (최신)
- `claude-sonnet-4-20250514` - Claude Sonnet 4
- `claude-3-5-sonnet-20241022` - Claude 3.5 Sonnet
- `claude-3-5-haiku-20241022` - Claude 3.5 Haiku
- `claude-3-opus-20240229` - Claude 3 Opus
- `claude-3-sonnet-20240229` - Claude 3 Sonnet
- `claude-3-haiku-20240307` - Claude 3 Haiku

### Gemini 모델

- `gemini-2.0-flash-exp` - Gemini 2.0 Flash (실험적)
- `gemini-1.5-pro` - Gemini 1.5 Pro
- `gemini-1.5-flash` - Gemini 1.5 Flash
- `gemini-1.0-pro` - Gemini 1.0 Pro

## 플러그인 사용법

Claude Code에서 플러그인으로 사용하려면:

```bash
claude --plugin-dir /path/to/AGCC
```

사용 가능한 명령어:

- `/antigravity-auth:setup` - 설정 도움말
- `/antigravity-auth:models` - 사용 가능한 모델 목록

## API 키 헬퍼

Claude Code의 `apiKeyHelper` 기능을 사용하여 자동으로 토큰을 갱신할 수 있습니다:

```json
{
  "apiKeyHelper": "/path/to/AGCC/scripts/get-api-key.sh"
}
```

필요한 환경 변수:

```bash
export ANTIGRAVITY_AUTH_URL=http://localhost:8081
export ANTIGRAVITY_EMAIL=your@email.com
export ANTIGRAVITY_PASSWORD=your-password
```

## 아키텍처

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Claude Code   │────▶│  LLM Gateway     │────▶│  Claude API     │
│                 │     │  (Port 8080)     │     │  (Anthropic)    │
└─────────────────┘     │                  │     └─────────────────┘
                        │                  │
                        │                  │     ┌─────────────────┐
                        │                  │────▶│  Gemini API     │
                        └──────────────────┘     │  (Google)       │
                               │                 └─────────────────┘
                               │
                        ┌──────────────────┐
                        │  Auth Server     │
                        │  (Port 8081)     │
                        └──────────────────┘
```

## 보안

- JWT 기반 인증으로 안전한 토큰 관리
- API 키는 서버에만 저장되어 클라이언트에 노출되지 않음
- 토큰 만료 및 갱신 메커니즘 내장
- CORS 지원

## 라이선스

MIT License

## 기여

이슈와 PR을 환영합니다! [GitHub Issues](https://github.com/HITEYY/AGCC/issues)
