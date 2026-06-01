# ChatHub 프로젝트 종합 분석

> 분석일: 2026-05-29
> 분석 범위: 전체 코드베이스 아키텍처, 봇 구현, 서비스 레이어, 빌드 시스템

---

## 1. 프로젝트 개요

| 항목 | 내용 |
|------|------|
| **프로젝트명** | ChatHub |
| **버전** | 1.45.7 |
| **유형** | Chrome Extension (Manifest V3) |
| **프레임워크** | React 18 + TypeScript |
| **빌드 도구** | Vite + @crxjs/vite-plugin |
| **상태관리** | Jotai (jotai-immer) |
| **스타일링** | Tailwind CSS + SCSS |
| **라우팅** | @tanstack/react-router (Hash History) |
| **i18n** | i18next |
| **패키지매니저** | Yarn 4.0.1 (Berry) |

### 주요 기능
- 여러 AI 채팅봇을 하나의 앱에서 동시 사용 (ChatGPT, Claude, Gemini, Bing 등)
- 봇 간 답변 비교를 위한 멀티 패널 레이아웃 (2/3/4/6 패널)
- ChatGPT API, GPT-4 Browsing 지원
- 프롬프트 라이브러리 (커스텀 + 커뮤니티)
- 대화 기록 로컬 저장
- 데이터 내보내기/가져오기
- 대화를 마크다운으로 공유
- 다크 모드
- 프리미엄 라이선스 시스템

---

## 2. 디렉토리 구조

```
E:\workspace\multichat\
├── src/
│   ├── app/                    # 메인 애플리케이션
│   │   ├── bots/               # 채팅봇 구현체 (24개)
│   │   ├── components/         # 재사용 가능한 UI 컴포넌트
│   │   ├── hooks/              # 커스텀 React 훅
│   │   ├── i18n/               # 국제화 설정
│   │   ├── pages/              # 페이지 컴포넌트
│   │   ├── state/              # Jotai 아톰 정의
│   │   ├── utils/              # 유틸리티 함수
│   │   ├── router.tsx          # TanStack Router 설정
│   │   ├── main.tsx            # 앱 엔트리포인트
│   │   └── consts.ts           # 상수 정의
│   ├── background/             # Service Worker (Manifest V3)
│   ├── content-script/         # 콘텐츠 스크립트
│   ├── rules/                  # Declarative Net Request 규칙
│   ├── services/               # 비즈니스 로직 레이어
│   │   ├── agent/              # 에이전트 (웹 검색 통합)
│   │   ├── storage/            # 스토리지 관리
│   │   ├── server-api.ts       # 서버 API 통신
│   │   ├── chat-history.ts     # 대화 기록 관리
│   │   ├── user-config.ts      # 사용자 설정 관리
│   │   ├── premium.ts          # 프리미엄 라이선스
│   │   └── ...
│   ├── types/                  # TypeScript 타입 정의
│   └── utils/                  # 공통 유틸리티
├── public/                     # 정적 리소스
├── workflows/                  # 워크플로우 정의
└── 000.AICOWORK/               # 프로젝트 메타데이터
```

---

## 3. 아키텍처 분석

### 3.1 라우팅 구조

**라우터**: TanStack Router (Hash History 사용)

```
rootRoute
└── layoutRoute (Layout 컴포넌트)
    ├── indexRoute (/) → MultiBotChatPanel
    ├── chatRoute (/chat/$botId) → SingleBotChatPanel
    ├── settingRoute (/setting) → SettingPage
    └── premiumRoute (/premium) → PremiumPage
```

| 경로 | 컴포넌트 | 설명 |
|------|----------|------|
| `#/` | MultiBotChatPanel | 메인 화면 - 멀티 봇 비교 |
| `#/chat/:botId` | SingleBotChatPanel | 개별 봇 채팅 |
| `#/setting` | SettingPage | 설정 페이지 |
| `#/premium` | PremiumPage | 프리미엄 구매/관리 |

### 3.2 상태 관리 (Jotai)

**핵심 아톰** (`src/app/state/index.ts`):

```typescript
// 봇별 채팅 상태 패턴리
chatFamily = atomFamily((param: { botId, page }) => atomWithImmer({
  botId,
  bot: createBotInstance(botId),
  messages: ChatMessageModel[],
  generatingMessageId: string,
  abortController: AbortController | undefined,
  conversationId: string,
}))

// 글로벌 상태
licenseKeyAtom          // 라이선스 키
sidebarCollapsedAtom    // 사이드바 접힘 상태
themeColorAtom          // 테마 색상
sidePanelBotAtom        // 사이드 패널 활성 봇
showPremiumModalAtom    // 프리미엄 모달 표시 상태
```

**아톰 사용 패턴**:
- `atomWithStorage`: localStorage에 자동 동기화 (UI 설정)
- `atomFamily`: 봇별 독립적인 채팅 상태 관리
- `atomWithImmer`: Immer 기반 불변성 보장

### 3.3 컴포넌트 계층 구조

```
App (main.tsx)
└── RouterProvider
    └── Layout
        ├── Sidebar
        ├── Outlet (페이지 라우팅)
        ├── DiscountModal
        ├── PremiumModal
        └── ReleaseNotesModal
```

**주요 컴포넌트** (`src/app/components/`):

| 컴포넌트 | 역할 |
|----------|------|
| Layout.tsx | 메인 레이아웃 (사이드바 + 콘텐츠) |
| Sidebar/ | 네비게이션 사이드바 |
| Chat/ | 채팅 관련 컴포넌트들 |
| Chat/ConversationPanel | 개별 봇 채팅 패널 |
| Chat/ChatMessageInput | 메시지 입력 컴포넌트 |
| Chat/LayoutSwitch | 멀티 패널 레이아웃 전환 |
| Settings/ | 설정 관련 컴포넌트 |
| Premium/ | 프리미엄 관련 UI |
| PromptLibrary/ | 프롬프트 라이브러리 |
| Markdown/ | 마크다운 렌더링 |

---

## 4. 봇 구현 아키텍처

### 4.1 추상화 계층

```
AbstractBot (기본 추상 클래스)
├── doSendMessageGenerator() - 스트림 기반 응답 처리
├── sendMessage() - 공개 인터페이스
├── resetConversation() - 대화 초기화
└── AsyncAbstractBot (비동기 초기화 패턴)
    └── initializeBot() - 봇 초기화 로직
```

**이벤트 시스템**:
```typescript
type Event =
  | { type: 'UPDATE_ANSWER'; data: { text: string } }
  | { type: 'DONE' }
  | { type: 'ERROR'; error: ChatError }
```

### 4.2 지원 봇 목록 (18개)

| BotId | 클래스 | 연결 방식 | 설명 |
|-------|--------|-----------|------|
| `chatgpt` | ChatGPTBot | 멀티모드 | API/Webapp/Azure/Poe/OpenRouter |
| `claude` | ClaudeBot | 멀티모드 | API/Webapp/Poe/OpenRouter |
| `gemini` | GeminiBot | API | Google Generative AI SDK |
| `bing` | BingWebBot | 웹 | Bing Chat 웹 스크래핑 |
| `bard` | BardBot | 웹 | Google Bard 웹 스크래핑 |
| `perplexity` | PerplexityBot | 멀티모드 | Webapp/API |
| `grok` | GrokWebBot | 웹 | xAI Grok 웹 스크래핑 |
| `qianwen` | QianwenWebBot | 웹 | 알리바바 Qianwen 웹 |
| `baichuan` | BaichuanWebBot | 웹 | Baichuan 웹 |
| `xunfei` | XunfeiBot | 웹 | iFlytek Spark 웹 |
| `pi` | PiBot | 웹 | Inflection Pi 웹 |
| `vicuna/falcon/mistral/chatglm/llama/wizardlm/yi` | LMSYSBot | API | LMSYS Chatbot Arena API |

### 4.3 봇 패턴 분석

**패턴 1: 직접 API 호출** (ChatGPT API, Claude API, Gemini API)
- 사용자 API 키 필요
- SSE 스트리밍 응답 처리
- 대화 컨텍스트 로컬 유지

**패턴 2: 웹 스크래핑** (ChatGPT Webapp, Claude Web, Bing, Bard)
- 브라우저 쿠키/세션 활용
- 콘텐츠 스크립트 주입
- 페이지 DOM 파싱

**패턴 3: 프록시 서버** (Poe, LMSYS)
- 서버 사이드 프록시
- 폼키 디코딩 (Poe)

**패턴 4: 에이전트 통합** (Web Access 기능)
- 웹 검색 결과를 프롬프트에 주입
- `src/services/agent/` 모듈

### 4.4 ChatGPT 멀티모드 구현

```typescript
// src/app/bots/chatgpt/index.ts
ChatGPTBot extends AsyncAbstractBot {
  async initializeBot() {
    switch (chatgptMode) {
      case 'api':     → ChatGPTApiBot
      case 'azure':   → ChatGPTAzureApiBot
      case 'poe':     → PoeWebBot
      case 'openrouter': → OpenRouterBot
      default:        → ChatGPTWebBot
    }
  }
}
```

---

## 5. 서비스 레이어 분석

### 5.1 서비스 모듈 구조

```
src/services/
├── agent/              # 에이전트 (웹 검색 + LLM)
│   ├── index.ts        # 에이전트 실행 로직
│   ├── prompts.ts      # 에이전트 프롬프트
│   └── web-search/     # 웹 검색 구현
├── storage/            # 스토리지 관리
│   ├── language.ts     # 언어 설정
│   ├── open-times.ts   # 앱 실행 횟수
│   └── token-usage.ts  # 토큰 사용량
├── server-api.ts       # 서버 API (chathub.gg)
├── chat-history.ts     # 대화 기록 관리
├── user-config.ts      # 사용자 설정 관리
├── premium.ts          # 프리미엄 라이선스
├── lemonsqueezy.ts     # 결제 시스템 연동
├── proxy-fetch.ts      # 프록시 fetch
├── sentry.ts           # 에러 모니터링
├── release-notes.ts    # 릴리즈 노트
└── theme.ts            # 테마 관리
```

### 5.2 데이터 영속화

**Storage 전략**:

| 저장소 | 용도 | API |
|--------|------|-----|
| `chrome.storage.local` | 대화 기록 | `Browser.storage.local` |
| `chrome.storage.sync` | 사용자 설정 | `Browser.storage.sync` |
| `chrome.storage.session` | 세션 데이터 | `chrome.storage.session` |
| `localStorage` | 프리미엄 키, UI 상태 | `localStorage` |

**대화 기록 구조**:
```
conversations:{botId} → Conversation[] (id, createdAt)
conversation:{botId}:{cid}:messages → ChatMessageModel[]
```

### 5.3 사용자 설정 (`user-config.ts`)

**설정 항목**:
- OpenAI API 설정 (키, 호스트, 모델, 온도, 시스템 메시지)
- Azure OpenAI 설정
- Claude API 설정
- Perplexity 설정
- Gemini API 설정
- OpenRouter 설정
- Bing 대화 스타일
- Poe 모델 설정
- 활성화된 봇 목록
- 웹 접근 기능 활성화

### 5.4 서버 API (`server-api.ts`)

**chathub.gg 엔드포인트**:
- `POST /api/poe/decode-formkey` - Poe 폼키 디코딩
- `POST /api/premium/activate` - 라이선스 활성화
- `GET /api/premium/product` - 상품 정보
- `POST /api/premium/discount/create` - 할인 생성
- `GET /api/premium/info` - 구매 정보
- `GET /api/premium/discount/check` - 할인 확인

---

## 6. 빌드 시스템

### 6.1 Vite 설정

```typescript
// vite.config.ts
plugins: [
  tsconfigPaths(),           // 경로 별칭 (~/* → ./src/*)
  react({ babel: { plugins: [jotaiDebugLabel, jotaiReactRefresh] } }),
  crx({ manifest }),         // Chrome Extension 빌드
]
```

**빌드 특성**:
- `mode === 'production'` 시 console/debugger 제거
- 포트 5173 고정 (HMR)
- Rollup input: `app.html`

### 6.2 Manifest V3 설정

```typescript
// manifest.config.ts
{
  manifest_version: 3,
  background: { service_worker: 'src/background/index.ts', type: 'module' },
  side_panel: { default_path: 'sidepanel.html' },
  permissions: ['storage', 'unlimitedStorage', 'sidePanel', 'scripting'],
  host_permissions: ['https://*.bing.com/', 'https://*.openai.com/', ...],
  declarative_net_request: { rule_resources: [...] }
}
```

### 6.3 코드 품질 도구

| 도구 | 설정 파일 | 역할 |
|------|-----------|------|
| TypeScript | tsconfig.json | 정적 타입 검사 (strict 모드) |
| ESLint | .eslintrc.json | 린팅 |
| Prettier | .prettierrc | 코드 포맷팅 |
| Tailwind CSS | tailwind.config.cjs | 유틸리티 클래스 |
| PostCSS | postcss.config.cjs | CSS 처리 |

### 6.4 사용 스크립트

```json
{
  "dev": "vite",
  "build": "tsc && vite build"
}
```

---

## 7. 핵심 설계 패턴

### 7.1 봇 팩토리 패턴

```typescript
// src/app/bots/index.ts
export function createBotInstance(botId: BotId) {
  switch (botId) {
    case 'chatgpt': return new ChatGPTBot()
    case 'claude':  return new ClaudeBot()
    // ...
  }
}
```

### 7.2 AsyncAbstractBot 패턴

비동기 초기화가 필요한 봇을 위한 래퍼:
- 생성자에서 `initializeBot()` 호출
- 초기화 완료 전까지 DummyBot으로 대체
- 초기화 실패 시 에러 전파

### 7.3(atomFamily 패턴

봇별 독립적인 상태 관리:
```typescript
const chatFamily = atomFamily(
  (param: { botId, page }) => atomWithImmer({...}),
  (a, b) => a.botId === b.botId && a.page === b.page,
)
```

### 7.4 스트리밍 응답 패턴

```typescript
// ReadableStream + AsyncIterable
const stream = new ReadableStream({
  start(controller) {
    bot.doSendMessage({ onEvent(event) {
      if (event.type === 'UPDATE_ANSWER') controller.enqueue(event.data)
      if (event.type === 'DONE') controller.close()
    }})
  }
})
yield* streamAsyncIterable(stream)
```

---

## 8. 멀티 봇 비교 시스템

### 8.1 레이아웃 시스템

| 레이아웃 | 패널 수 | 설명 |
|----------|---------|------|
| `2` | 2 | 기본 (2봇 비교) |
| `3` | 3 | 3봇 비교 |
| `4` | 4 | 4봇 비교 |
| `sixGrid` | 6 | 6봇 비교 (프리미엄) |
| `imageInput` | 3 | 이미지 입력 (ChatGPT + Bing + Bard) |

### 8.2 프리미엄 기능

무료 사용자:
- 최대 2개 봇 동시 비교
- 이미지 입력 제한

프리미엄 사용자:
- 최대 6개 봇 동시 비교
- 이미지 입력 지원
- 모든 레이아웃 사용 가능

---

## 9. 보안 고려사항

### 9.1 API 키 관리
- `chrome.storage.sync`에 암호화 없이 저장 (브라우저 확장 프로그램 한계)
- 서버 전송 시 Bearer 헤더 사용

### 9.2 호스트 권한
```json
"host_permissions": [
  "https://*.bing.com/",
  "https://*.openai.com/",
  "https://bard.google.com/",
  "https://*.anthropic.com/",
  "https://*.claude.ai/",
  ...
]
```

### 9.3 Declarative Net Request
- Bing, DuckDuckGo, Qianwen, Baichuan, Perplexity 규칙 적용
- CORS 우회 및 요청 리다이렉트

---

## 10. 기술 부채 및 개선점

### 10.1 현재 문제점

1. **타입 안전성**
   - `any` 타입 사용 최소화 필요
   - `BotId` 유니온 타입 확장 시 수동 업데이트 필요

2. **상태 관리**
   - `atomFamily` 키 설계가 복잡 (botId + page)
   - 전역 상태 분산 (state/index.ts + MultiBotChatPanel 로컬 아톰)

3. **봇 초기화**
   - `AsyncAbstractBot`의 에러 핸들링 개선 필요
   - DummyBot 패턴의 잠재적 문제

4. **대화 기록**
   - `chrome.storage.local` 용량 제한 (5MB)
   - 대화 기록 무한 증가 문제

5. **중복 코드**
   - `TwoBotChatPanel`, `ThreeBotChatPanel`, `FourBotChatPanel`, `SixBotChatPanel` 유사 패턴
   - 동적 패널 생성으로 리팩토링 가능

### 10.2 개선 제안

1. **동적 패널 시스템**
   ```typescript
   // 하드코딩된 패널 컴포넌트 대신
   const DynamicChatPanel = ({ count }: { count: number }) => {
     const chats = Array.from({ length: count }, (_, i) => useChat(bots[i]))
     return <GeneralChatPanel chats={chats} />
   }
   ```

2. **봇 레지스트리 패턴**
   ```typescript
   const botRegistry = new Map<BotId, () => AbstractBot>()
   // instead of switch statement
   ```

3. **표준화된 에러 핸들링**
   - 각 봇의 에러 코드 통합
   - 사용자 친화적 에러 메시지

4. **대화 기록 아카이브**
   - 오래된 대화 자동 압축/삭제
   - 내보내기 기능 강화

---

## 11. 의존성 분석

### 11.1 핵심 의존성

| 패키지 | 버전 | 역할 |
|--------|------|------|
| react | ^18.2.0 | UI 프레임워크 |
| jotai | ^2.6.0 | 상태 관리 |
| @tanstack/react-router | ^1.43.6 | 라우팅 |
| @crxjs/vite-plugin | 2.0.0-beta.21 | CRX 빌드 |
| webextension-polyfill | ^0.10.0 | 브라우저 확장 API |
| i18next | ^23.7.11 | 국제화 |
| tailwindcss | ^3.4.0 | 유틸리티 CSS |
| framer-motion | ^10.16.16 | 애니메이션 |
| @google/generative-ai | ^0.1.3 | Gemini API |

### 11.2 개발 의존성

| 패키지 | 버전 | 역할 |
|--------|------|------|
| typescript | ^5.3.3 | 타입 시스템 |
| vite | 4.5.1 | 빌드 도구 |
| eslint | ^8.56.0 | 린팅 |
| prettier | ^3.1.1 | 포맷팅 |

---

## 12. 결론

### 강점
1. **모듈화된 봇 구현**: 추상 클래스 기반의 일관된 인터페이스
2. **유연한 설정 시스템**: 여러 봇 모드 지원 (API/Webapp/Poe/OpenRouter)
3. **좋은 UX**: 실시간 스트리밍, 멀티 패널 비교
4. **국제화 지원**: 다국어 대응

### 약점
1. **상태 관리 복잡성**: atomFamily + 로컬 상태 혼합
2. **코드 중복**: 패널 컴포넌트들 간 유사 패턴
3. **스토리지 제한**: chrome.storage 용량 문제
4. **테스트 부재**: 단위/통합 테스트 미구현

### 개선 우선순위
1. **P0**: 대화 기록 관리 개선 (용량/아카이브)
2. **P1**: 패널 컴포넌트 리팩토링 (동적 생성)
3. **P2**: 테스트 스위트 구축
4. **P3**: 에러 핸들링 표준화

---

*분석 완료. 추가 분석이 필요한 영역이 있다면 말씀해주세요.*
