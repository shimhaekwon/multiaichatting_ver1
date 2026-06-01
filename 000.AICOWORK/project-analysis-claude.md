# ChatHub 프로젝트 완전 분석 (project-analysis-claude)

> 분석 대상: `E:\workspace\multichat`
> 분석일: 2026-05-29
> 분석 도구: Claude Code (Opus 4.7)
> 분석 범위: 소스 240개 파일 / TS·TSX 약 9,430 LOC 전수 구조 분석

---

## 1. 한눈에 보기 (Executive Summary)

**ChatHub** 는 ChatGPT, Gemini, Claude, Bing, Grok 등 다수의 AI 챗봇을 **하나의 확장 프로그램 안에서 동시에** 사용·비교할 수 있게 해주는 **Chrome/Edge 브라우저 확장(Manifest V3)** 이다. React + TypeScript + Vite 로 빌드되며, 사이드패널(side panel)과 전체 페이지(full app) 두 가지 모드로 동작한다.

핵심 가치 제안은 **"All-in-One"** — 한 화면을 2/3/4/6 분할하여 여러 봇에게 동일 질문을 한 번에 던지고 답변을 나란히 비교하는 것이다.

| 항목 | 내용 |
|------|------|
| 제품명 | ChatHub (All-in-one chatbot client) |
| 종류 | 브라우저 확장 (Manifest V3) |
| 현재 버전 | `1.45.7` (manifest.config.ts) |
| 프레임워크 | React 18 + TypeScript 5.3 + Vite 4.5 |
| 패키지 매니저 | Yarn 4.0.1 (Berry) |
| 상태관리 | Jotai (+ jotai-immer) |
| 라우팅 | @tanstack/react-router (hash history) |
| 스타일 | Tailwind CSS 3.4 + SCSS |
| 지원 봇 | 18종 (API/웹 혼합) |
| 다국어 | 10개 언어 |
| 수익모델 | Premium 라이선스 (Lemon Squeezy) |
| 코드 규모 | TS·TSX 약 9,430 LOC, 소스 240 파일 |

> 참고: `E:\workspace\multichat` 의 git 저장소는 `master` 브랜치에 커밋이 없는 상태(작업 트리만 존재)다. 원본은 오픈소스 ChatHub(`chathub.gg`) 코드베이스로 보인다.

---

## 2. 기술 스택 상세

### 2.1 런타임 & 빌드
- **React 18.2** — UI 라이브러리
- **TypeScript 5.3** — `strict: true`, path alias `~* → ./src/*` (tsconfig.json)
- **Vite 4.5** — 번들러. `@crxjs/vite-plugin` 2.0 beta 로 MV3 매니페스트/HMR 처리
- **빌드 명령**: `yarn build` → `tsc && vite build` (타입체크 후 번들)
- **프로덕션 최적화**: `esbuild.drop: ['console','debugger']` 로 콘솔 제거 (vite.config.ts:26)
- **진입점**: `app.html`(전체 앱), `sidepanel.html`(사이드패널) (vite.config.ts:22)

### 2.2 주요 의존성 (역할별)

| 분류 | 라이브러리 |
|------|-----------|
| 상태 | `jotai`, `jotai-immer`, `immer` |
| 라우팅 | `@tanstack/react-router` |
| 데이터 패칭 | `swr`, `ofetch`, `async-cache-dedupe`, `@epic-web/cachified` |
| UI 컴포넌트 | `@headlessui/react`, `@floating-ui/react`, `@radix-ui/react-tooltip`, `framer-motion` |
| 마크다운/코드 | `react-markdown`, `remark-*`, `rehype-*`, `highlight.js`, `github-markdown-css`, `turndown` |
| AI SDK | `@google/generative-ai` (Gemini) |
| 스트리밍 | `eventsource-parser`, `websocket-as-promised` |
| 다국어 | `i18next`, `react-i18next`, `i18next-browser-languagedetector` |
| 확장 API | `webextension-polyfill`, `chrome-types` |
| 유틸 | `lodash-es`, `dayjs`, `nanoid`, `uuid`, `clsx`, `tailwind-merge`, `fuse.js`(검색), `js-base64` |
| 이미지 | `browser-image-compression`, `browser-fs-access` |
| 토크나이저 | `gpt3-tokenizer` |
| 분석/모니터링 | `plausible-tracker`, `@sentry/react` |

---

## 3. 디렉토리 구조

```
multichat/
├── manifest.config.ts          # MV3 매니페스트 (동적 생성)
├── vite.config.ts              # 빌드 설정
├── app.html / sidepanel.html   # 두 진입점
├── _locales/                   # 확장 메타 다국어 (appName, appDesc)
├── public/                     # 정적 자원
└── src/
    ├── app/                    # ── React 프론트엔드 ──
    │   ├── main.tsx            # 전체 앱 루트
    │   ├── sidepanel.tsx       # 사이드패널 루트
    │   ├── router.tsx          # 라우트 정의 (hash history)
    │   ├── bots/               # ★ 봇 추상화 레이어 (23개 하위 폴더)
    │   ├── components/         # UI 컴포넌트 (11개 그룹)
    │   ├── pages/              # 페이지 (Multi/Single/SidePanel/Setting/Premium)
    │   ├── state/              # Jotai atoms
    │   ├── hooks/              # 커스텀 훅
    │   ├── i18n/locales/       # 9개 언어 JSON (+영어 기본)
    │   └── utils/              # 앱 레벨 유틸 (이미지압축, export 등)
    ├── background/             # ── 서비스 워커 ──
    │   ├── index.ts            # 메인 SW (명령/탭/메시지 라우팅)
    │   ├── source.ts           # 설치 출처 추적
    │   └── twitter-cookie.ts   # Grok용 Twitter CSRF 추출
    ├── content-script/         # ── 콘텐츠 스크립트 ──
    │   └── chatgpt-inpage-proxy.ts  # ChatGPT 탭 프록시 실행기
    ├── rules/                  # ── declarativeNetRequest 규칙 ──
    │   └── {bing,ddg,qianwen,baichuan,pplx}.json  # 헤더 스푸핑(CORS 우회)
    ├── services/               # ── 플랫폼 서비스 ──
    │   ├── user-config.ts      # 사용자 설정 (Sync Storage)
    │   ├── proxy-fetch.ts      # CORS 우회 fetch 터널
    │   ├── premium.ts          # 라이선스 활성화
    │   ├── lemonsqueezy.ts     # Lemon Squeezy API
    │   ├── server-api.ts       # chathub.gg 백엔드 클라이언트
    │   ├── chat-history.ts     # 대화 영속화
    │   ├── prompts.ts          # 프롬프트 라이브러리
    │   ├── agent/              # ★ 웹검색 에이전트 (ReAct)
    │   └── storage/            # 토큰사용량/오픈횟수/언어
    ├── types/                  # 공유 타입 (chat, messaging)
    └── utils/                  # 공통 유틸 (sse, errors, encoding 등)
```

### 파일 통계
| 확장자 | 개수 | 비고 |
|--------|------|------|
| `.ts` | 95 | 로직·서비스·봇 |
| `.tsx` | 66 | React 컴포넌트 |
| `.svg` | 31 | 아이콘 |
| `.png/.jpg/.jpeg` | 22 | 로고·스크린샷 |
| `.json` | 14 | 규칙·로케일 |
| `.graphql` | 7 | Poe GraphQL 쿼리 |

---

## 4. 매니페스트 & 권한 (보안 관점)

`manifest.config.ts` 기준:

```ts
manifest_version: 3
permissions: ['storage','unlimitedStorage','sidePanel',
              'declarativeNetRequestWithHostAccess','scripting']
host_permissions: [bing, openai, bard.google, chathub.gg,
                   duckduckgo, poe, anthropic, claude.ai]
optional_host_permissions: ['https://*/*', 'wss://*/*']   # 런타임 동적 요청
```

- **service_worker**: `src/background/index.ts` (ES module)
- **content_scripts**: `https://chat.openai.com/*` 에만 `chatgpt-inpage-proxy.ts` 주입
- **side_panel**: `sidepanel.html`
- **commands**: `open-app` 단축키 `Alt+J`(Win/Linux), `Cmd+J`(Mac)
- **declarative_net_request**: 5개 룰셋(bing/ddg/qianwen/baichuan/pplx) 기본 활성화

> ⚠️ **보안 주의점**: `optional_host_permissions: ['https://*/*','wss://*/*']` 는 사실상 전 사이트 접근 권한을 (사용자 동의 후) 요청할 수 있음을 의미한다. 이는 웹앱 모드 봇들이 임의 도메인의 인증 쿠키를 사용해 요청하기 위함이며, 본 확장의 가장 강력한 권한이다.

---

## 5. 아키텍처: 3개 레이어

ChatHub 는 명확하게 **3개 레이어**로 분리된다.

```
┌─────────────────────────────────────────────────┐
│  ① 프론트엔드 / UI / 상태 (src/app/components,    │
│     pages, state, hooks)                          │
├─────────────────────────────────────────────────┤
│  ② 봇 추상화 레이어 (src/app/bots)                │
│     AbstractBot → 18종 봇 구현                     │
├─────────────────────────────────────────────────┤
│  ③ 플랫폼 / 서비스 / 인프라                        │
│     (background, content-script, rules, services) │
└─────────────────────────────────────────────────┘
```

---

## 6. ① 봇 추상화 레이어 (핵심)

### 6.1 기반 클래스 — `src/app/bots/abstract-bot.ts`

모든 봇은 `AbstractBot` 추상 클래스를 상속한다.

```ts
abstract class AbstractBot {
  sendMessage(params: MessageParams)          // 공개 진입점 → 비동기 제너레이터 반환
  protected doSendMessageGenerator(params)     // ReadableStream<AnwserPayload> 래핑
  abstract doSendMessage(params: SendMessageParams): Promise<void>  // 구현 계약
  abstract resetConversation(): void
  get name(): string | undefined
  get supportsImageInput(): boolean            // 기본 false
}
```

**이벤트 기반 스트리밍 계약** (`Event` 타입):
- `UPDATE_ANSWER` → 스트림에 청크 enqueue (누적 텍스트)
- `DONE` → 스트림 close
- `ERROR` → `ChatError` 로 래핑 후 stream error (단, 사용자 abort 는 무시)

에러는 `wrapError()` 가 처리하며 모든 예외를 **Sentry 로 캡처**한다. `signal.aborted` 인 경우(사용자 취소)는 에러로 처리하지 않는다.

**`AsyncAbstractBot`** — 비동기 초기화가 필요한 봇용 래퍼. 생성 시 `DummyBot` 으로 동작하다가 `initializeBot()` 완료 후 실제 봇으로 교체. 초기화 실패 시 `doSendMessage` 호출 시점에 에러를 throw. (API 키 검증·모드 선택이 필요한 ChatGPT/Claude/Perplexity 가 이를 사용)

### 6.2 팩토리 — `src/app/bots/index.ts`

`createBotInstance(botId: BotId)` 가 `switch` 로 봇 ID → 인스턴스를 매핑한다. **18종 BotId**:

`chatgpt, bing, bard, claude, perplexity, xunfei, vicuna, falcon, mistral, chatglm, llama, pi, wizardlm, qianwen, baichuan, yi, grok, gemini`

이 중 LMSYS 계열 7종(vicuna/chatglm/llama/wizardlm/falcon/mistral/yi)은 단일 `LMSYSBot` 클래스에 모델명만 다르게 주입한다:

| BotId | LMSYS 모델명 |
|-------|-------------|
| vicuna | `vicuna-33b` |
| chatglm | `chatglm2-6b` |
| llama | `llama-2-70b-chat` |
| wizardlm | `wizardlm-13b` |
| falcon | `falcon-180b-chat` |
| mistral | `mixtral-8x7b-instruct-v0.1` |
| yi | `yi-34b-chat` |

### 6.3 봇별 구현 (백엔드 / 연동 방식)

| 봇 | 디렉토리 | 백엔드 | 방식 |
|----|----------|--------|------|
| **ChatGPT** | chatgpt/ | OpenAI API / Web / Azure / Poe / OpenRouter | 하이브리드(모드 선택) |
| **Bing** | bing/ | Bing Chat (sydney) | WebSocket (커스텀 프레이밍) |
| **Bard** | bard/ | Google Bard | 웹 스크래핑 (쿠키 인증) |
| **Claude** | claude/ | Claude API / Web / Poe / OpenRouter | 하이브리드(모드 선택) |
| **claude-api** | claude-api/ | `api.anthropic.com/v1/complete` | API (SSE) |
| **claude-web** | claude-web/ | `claude.ai/api/append_message` | 웹 (SSE, 쿠키) |
| **chatgpt-api** | chatgpt-api/ | `{host}/v1/chat/completions` | API (SSE, 비전 지원) |
| **chatgpt-azure** | chatgpt-azure/ | Azure OpenAI 엔드포인트 | API (SSE) |
| **chatgpt-webapp** | chatgpt-webapp/ | `chat.openai.com/backend-api` | 웹 (proxyFetch + SSE) |
| **Gemini** | gemini-api/ | `@google/generative-ai` SDK | API (SDK 스트림) |
| **Grok** | grok/ | `api.twitter.com/2/grok` | API (Twitter 쿠키/CSRF) |
| **Gradio** | gradio/ | 범용 Gradio WebSocket | WebSocket |
| **LMSYS** | lmsys/ | `chat.lmsys.org/queue/join` | WebSocket (Gradio 상속) |
| **OpenRouter** | openrouter/ | `openrouter.ai/api/v1` | API (SSE) |
| **Perplexity** | perplexity/ | API / Labs Web | 하이브리드 |
| **perplexity-api** | perplexity-api/ | `api.perplexity.ai` | API (SSE) |
| **perplexity-web** | perplexity-web/ | `labs-api.perplexity.ai` | WebSocket (Socket.IO) |
| **Pi** | pi/ | `pi.ai/api/chat` | 웹 (SSE) |
| **Poe** | poe/ | Poe (GraphQL + WS) | 웹 (GraphQL 뮤테이션 + WS 구독) |
| **Qianwen** | qianwen/ | `qianwen.aliyun.com` | 웹 (SSE, CSRF+쿠키) |
| **Xunfei** | xunfei/ | `xinghuo.xfyun.cn` | 웹 (SSE, Base64 디코딩) |
| **Baichuan** | baichuan/ | `baichuan-ai.com/api/chat` | 웹 (raw 스트림) |

> 정정: 별도의 `claude-azure` 봇 디렉토리는 존재하지 않는다. Azure 는 `chatgpt-azure` 가 ChatGPT API 베이스를 공유한다.

### 6.4 스트리밍 처리 4가지 패턴

| 패턴 | 사용 봇 | 구현 |
|------|---------|------|
| **SSE** | ChatGPT API, Claude, Perplexity API, OpenRouter, Qianwen, Pi, Xunfei | `parseSSEResponse()` (`src/utils/sse.ts`, eventsource-parser) |
| **WebSocket** | Bing, Poe, Perplexity Web, Gradio, LMSYS | `websocket-as-promised` + 커스텀 pack/unpack |
| **Raw 스트림** | Grok, Baichuan | `streamAsyncIterable(resp.body)` + `TextDecoder` 줄단위 파싱 |
| **공식 SDK** | Gemini | `chatSession.sendMessageStream()` |

### 6.5 공통 메커니즘
- **API 키 저장**: `Browser.storage.sync` (디바이스 간 동기화) — openai/claude/azure/openrouter/perplexity/gemini
- **호스트 권한 요청**: `requestHostPermission()` — 웹앱 봇이 런타임에 동적 권한 요청, 거부 시 `MISSING_HOST_PERMISSION`
- **대화 컨텍스트**: 각 봇 인스턴스가 `conversationContext` 멤버로 conversationId·메시지 이력·CSRF 토큰 등을 보관, `resetConversation()` 으로 초기화
- **이미지 입력**: ChatGPT API(base64), ChatGPT Web/Bard/Bing(전용 업로드 API) 지원
- **웹 접근(에이전트)**: `chatgptWebAccess`/`claudeWebAccess` 설정 시 프롬프트를 에이전트로 감싸 웹검색 후 재질의

### 6.6 에러 코드 (`src/utils/errors.ts`)
`ChatError(message, code)` + `ErrorCode` enum. 주요 코드: `API_KEY_NOT_SET`, `CHATGPT_AUTH`, `CHATGPT_INSUFFICIENT_QUOTA`, `BING_CAPTCHA`, `MISSING_HOST_PERMISSION`, `POE_MESSAGE_LIMIT`, `CONVERSATION_LIMIT`, `TWITTER_UNAUTHORIZED`, `GROK_UNAVAILABLE`, `NETWORK_ERROR`, `UNKOWN_ERROR`(원본 오타 그대로).

---

## 7. ② 프론트엔드 / UI / 상태 레이어

### 7.1 진입 & 라우팅
- `src/app/main.tsx` — 전체 앱 루트. RouterProvider + i18n + Sentry + Plausible 초기화
- `src/app/sidepanel.tsx` — 사이드패널 루트. `usePremium()` 으로 프리미엄 게이트 후 `SidePanelPage` 렌더
- `src/app/router.tsx` — `createHashHistory()` 기반 (확장 환경이라 서버 라우트 불필요)

| 라우트 | 페이지 | 설명 |
|--------|--------|------|
| `/` | MultiBotChatPanel | All-in-One 동시 채팅 (2/3/4/6 분할 + 이미지 입력) |
| `/chat/$botId` | SingleBotChatPanel | 단일 봇 대화 |
| `/setting` | SettingPage | 설정·API 키 관리 |
| `/premium` | PremiumPage | 라이선스 활성화·구매 |

### 7.2 컴포넌트 그룹 (`src/app/components/`)

| 그룹 | 주요 컴포넌트 | 역할 |
|------|--------------|------|
| **Chat** | ConversationPanel, ChatMessageList, ChatMessageInput, ChatMessageCard, LayoutSwitch, WebAccessCheckbox | 채팅 UI 핵심. 메시지 목록·입력·웹접근 토글·레이아웃 전환 |
| **Settings** | EnabledBotsSettings, ChatGPT/Claude/Perplexity 각 모드별 설정, ShortcutPanel, ExportDataPanel | 봇별 설정 패널 |
| **Premium** | Modal, DiscountModal, FeatureList, PriceSection, DiscountBadge, Testimonials | 프리미엄 업셀/할인 |
| **History** | Dialog, Content | 대화 이력 검색·로드 (검색은 프리미엄 전용) |
| **Share** | Dialog, MarkdownView, ShareGPTView | 마크다운/ShareGPT 공유 |
| **Sidebar** | index, NavLink, PremiumEntry | 좌측 네비게이션 |
| **Markdown** | index | react-markdown + 수식·GFM·코드 하이라이트 |
| **PromptLibrary** | Dialog, Library | 프롬프트 라이브러리 |
| **ThemeSettingModal** | index | 테마 모드/색상/줌/언어 |
| **Modals** | ReleaseNotesModal | 릴리스 노트 |
| (공용) | Button, Dialog, Select, Tooltip, Toggle, PromptCombobox | UI 프리미티브 |

### 7.3 상태관리 — Jotai (`src/app/state/index.ts`)

| Atom | 역할 | 영속성 |
|------|------|--------|
| `chatFamily({botId,page})` | 봇별 대화 상태(messages, generatingMessageId, abortController, conversationId) | 메모리 |
| `licenseKeyAtom` | 라이선스 키 | Storage |
| `sidebarCollapsedAtom` | 사이드바 접힘 | Storage |
| `themeColorAtom`, `followArcThemeAtom` | 테마 색상 | Storage |
| `sidePanelBotAtom` | 사이드패널 선택 봇 | Storage |
| `layoutAtom` + `{two,three,four,six}PanelBotsAtom` | 레이아웃별 선택 봇 | Storage |
| `showPremiumModalAtom`, `showDiscountModalAtom`, `releaseNotesAtom` | 모달 상태 | 메모리 |

**All-in-One 동시 채팅 모델**: 각 분할 패널이 독립적으로 `useChat(botId)` 훅을 통해 별도 `chatFamily` atom 을 가진다. 부모(`GeneralChatPanel`)의 `sendAllMessage()` 가 선택된 모든 봇에게 동시에 메시지를 브로드캐스트하되, 각 봇은 자체 `AbortController` 로 독립 스트리밍한다. 상태 격리가 보장되어 봇 간 오염이 없다.

### 7.4 훅 (`src/app/hooks/`)
| 훅 | 역할 |
|----|------|
| `useChat(botId)` | 단일 봇 대화 제어 (스트리밍 송신/중단/리셋, immer 드래프트 변경, IndexedDB 영속화) |
| `useEnabledBots()` | 활성화된 봇 목록 (SWR) |
| `usePremium()` | 프리미엄 라이선스 검증 |
| `usePurchaseInfo()` / `useDiscountCode()` | 가격·할인 정보 |
| `useUserConfig()` | 사용자 설정 조회 (SWR suspense) |

### 7.5 다국어 (10개 언어)
영어(기본) + 9개 JSON: 간체/번체 중국어, 스페인어, 포르투갈어, 일본어, 독일어, 프랑스어, 인도네시아어, 태국어. `i18next-browser-languagedetector` 로 자동 감지, ThemeSettingModal 에서 수동 변경.

---

## 8. ③ 플랫폼 / 서비스 / 인프라 레이어

### 8.1 백그라운드 서비스 워커 (`src/background/index.ts`)
- `open-app` 단축키/액션 클릭 시 앱 탭 생성·활성화 (설정된 startupPage 로 라우팅)
- 콘텐츠 스크립트가 세션 스토리지에 접근하도록 `setAccessLevel('TRUSTED_AND_UNTRUSTED_CONTEXTS')`
- 최초 설치 시 설정 페이지 오픈 + `trackInstallSource()` 호출
- `read-twitter-csrf-token` 메시지 라우팅 (Grok 연동, `twitter-cookie.ts`)

### 8.2 콘텐츠 스크립트 & 프록시 (CORS 우회의 핵심)
`src/content-script/chatgpt-inpage-proxy.ts` + `src/services/proxy-fetch.ts`:

MV3 에서 확장 컨텍스트는 임의 출처로 인증 요청을 할 수 없다. ChatHub 는 **ChatGPT 탭 자체를 프록시**로 활용한다:
1. 메인 앱이 `proxyFetch(tabId, url, options)` 호출
2. `Browser.tabs.connect()` 포트로 콘텐츠 스크립트(`setupProxyExecutor`)에 요청 전달
3. 콘텐츠 스크립트가 **해당 출처의 인증 권한으로** `fetch()` 실행
4. 응답 메타데이터 → 본문 청크 순으로 포트를 통해 스트리밍 (`uint8Array2String` 인코딩)

이 때문에 웹앱 모드 사용 시 "이 탭을 열어두세요" 안내가 표시된다.

### 8.3 declarativeNetRequest 헤더 스푸핑 (`src/rules/*.json`)

각 봇 웹 API 의 CORS/출처 검증을 우회하기 위해 요청 헤더를 위장한다:

| 룰셋 | 대상 | 헤더 조작 | 목적 |
|------|------|-----------|------|
| `bing.json` | bing.com | origin/referer → `www.bing.com` | 공식 Bing 출처로 위장 |
| `ddg.json` | duckduckgo.com | origin 설정, referer 제거 | DDG 검색 출처 우회 |
| `pplx.json` | labs-api.perplexity.ai | UA → iOS, `X-Client-Name: Perplexity-iOS` | 모바일 클라이언트 위장 |
| `qianwen.json` | qianwen.aliyun.com | origin/referer → `tongyi.aliyun.com` | 공식 통이 웹 위장 |
| `baichuan.json` | baichuan-ai.com | origin/referer → 자기 도메인 | 백천 API 출처 위장 |

### 8.4 서비스 목록 (`src/services/`)

| 서비스 | 파일 | 역할 |
|--------|------|------|
| 사용자 설정 | user-config.ts | Sync Storage, 기본값 병합, 구버전 마이그레이션 |
| 프록시 fetch | proxy-fetch.ts | 포트 기반 양방향 스트리밍 터널 |
| 프리미엄 | premium.ts | 라이선스 활성/검증 (localStorage, 디바이스별) |
| Lemon Squeezy | lemonsqueezy.ts | `/v1/licenses/validate·deactivate` |
| 백엔드 클라이언트 | server-api.ts | chathub.gg API (premium/discount/prompts/source/poe) |
| 대화 이력 | chat-history.ts | `conversations:{botId}` + 메시지 영속화 |
| 프롬프트 | prompts.ts | 로컬 + 커뮤니티(`/api/community-prompts`) |
| 릴리스 노트 | release-notes.ts | 버전 비교 후 변경점 표시 |
| Sentry | sentry.ts | 에러 리포팅 (프로덕션, depth 3) |
| 저장소 | storage/{token-usage,open-times,language}.ts | 토큰 사용량·앱 오픈 횟수·언어 |

### 8.5 웹검색 에이전트 (`src/services/agent/`)
ReAct 스타일 에이전트:
1. 사용자 입력을 JSON 프롬프트 템플릿으로 감쌈 → LLM 이 `{"action": "web_search"|"Final Answer", "action_input": ...}` 출력
2. `web_search` 면 `searchRelatedContext()` 실행 → 원 질문에 검색 컨텍스트 주입 후 재질의
3. **검색 제공자**: DuckDuckGo HTML(`html.duckduckgo.com`) + Bing News, 결과를 교차 병합(최대 15개)
4. **캐싱**: `@epic-web/cachified` 5분 인메모리 캐시

---

## 9. 수익화 / 프리미엄 게이팅

- **라이선스 저장**: `localStorage['premium']` = `{licenseKey, instanceId}` (디바이스별, 동기화 안 함)
- **인스턴스 식별**: `"{OS} / {Browser}"` 형식 → 동일 라이선스 다중 기기 활성화 가능
- **검증 흐름**: `getPremiumActivation()`(로컬) → `validatePremium()` → Lemon Squeezy API
- **프리미엄 전용 기능**: 3개 이상 분할 레이아웃, 이미지 입력 비교, 이력 검색, 커스텀 테마 색상
- **할인 캠페인**: 앱 오픈 횟수·프리미엄 모달 노출 횟수를 백엔드(`/api/premium/discount/check`)에 보내 할인 모달 노출 결정
- **결제**: Lemon Squeezy 체크아웃 링크

---

## 10. 분석 / 모니터링

- **Plausible** (`src/app/plausible.ts`): `domain: chathub.gg`, hashMode. `send_message`, `switch_bot`, `switch_all_in_one_layout`, `open_history_dialog`, `click_buy_premium`, `change_theme_*` 등 다수 이벤트 추적. 모든 이벤트에 확장 버전 포함
- **Sentry**: 프로덕션 에러 캡처, `ExtraErrorDataIntegration(depth:3)`, sampleRate 1.0

---

## 11. 핵심 데이터 흐름

```
사용자 입력
   ↓
useChat → bot.sendMessage()  (AbstractBot)
   ↓
[모드 분기]
   ├─ 웹앱 모드 → proxyFetch(ChatGPT탭) → 콘텐츠스크립트 fetch → SSE 파싱
   ├─ API 모드 → 직접 fetch(+API키) → SSE/SDK 스트림
   └─ 웹접근 ON → agent.execute() → DDG+Bing 검색 → 컨텍스트 주입 후 재질의
   ↓
이벤트(UPDATE_ANSWER) → ReadableStream → UI 실시간 렌더
   ↓
대화 이력 → chat-history.ts (Storage)   |  이벤트 → Plausible  |  에러 → Sentry
```

---

## 12. 평가 및 특이사항

### 강점
1. **봇 추상화 설계가 우수** — `AbstractBot` / `AsyncAbstractBot` 의 이벤트 스트림 계약 덕분에 18종의 이질적 백엔드(REST/SSE/WebSocket/GraphQL/SDK)를 일관된 인터페이스로 통합
2. **MV3 제약 우회 기법** — 콘텐츠 스크립트 프록시 + declarativeNetRequest 헤더 스푸핑으로 CORS 한계를 영리하게 극복
3. **상태 격리** — Jotai atomFamily 로 다중 봇 동시 채팅 시 패널 간 완전 독립
4. **확장성** — 새 봇 추가가 폴더 1개 + 팩토리 case 1줄로 끝나는 구조

### 주의/리스크
1. **웹 스크래핑 의존 봇의 취약성** — Bing/Bard/Poe/Pi/Qianwen/Xunfei/Baichuan/Grok 은 비공식 웹 엔드포인트와 쿠키에 의존 → 대상 서비스 변경 시 쉽게 깨짐 (유지보수 부담)
2. **광범위한 권한** — `optional_host_permissions: https://*/*` 는 보안 검토 대상. 사용자 신뢰 전제
3. **헤더 스푸핑 / 출처 위장** — 일부 봇 제공자의 ToS 위반 소지 가능성
4. **외부 백엔드 결합** — 프리미엄·할인·커뮤니티 프롬프트가 `chathub.gg` 백엔드에 종속

### 코드 품질
- TypeScript `strict` 모드, ESLint + Prettier 적용
- 프로덕션 빌드 시 console/debugger 제거
- `ErrorCode.UNKOWN_ERROR` 등 사소한 오타가 enum 에 그대로 존재(원본 코드 특성)

---

## 13. 부록: 주요 파일 인덱스

| 파일 | 설명 |
|------|------|
| `manifest.config.ts` | MV3 매니페스트 (동적 생성) |
| `vite.config.ts` | 빌드/플러그인 설정 |
| `src/app/bots/abstract-bot.ts` | 봇 기반 클래스·이벤트 계약 |
| `src/app/bots/index.ts` | 봇 팩토리·BotId 정의 |
| `src/app/router.tsx` | 라우트 정의 |
| `src/app/state/index.ts` | Jotai atoms |
| `src/app/hooks/use-chat.ts` | 대화 제어 핵심 훅 |
| `src/services/user-config.ts` | 사용자 설정 스키마 |
| `src/services/proxy-fetch.ts` | CORS 우회 프록시 |
| `src/services/agent/index.ts` | 웹검색 에이전트 |
| `src/utils/sse.ts` | SSE 파서 |
| `src/utils/errors.ts` | 에러 코드 |
| `src/rules/*.json` | 헤더 스푸핑 규칙 |

---

*본 분석은 소스 코드 정적 분석 기반이며, 실제 런타임 동작은 대상 AI 서비스의 현재 API 상태에 따라 달라질 수 있다.*
