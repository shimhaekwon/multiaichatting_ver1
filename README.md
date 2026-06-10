<p align="center">
    <img src="./src/assets/icon.png" width="150">
</p>

<h1 align="center">ChatHub — Multi-AI Chat Extension</h1>

<div align="center">

**Chrome 확장으로 여러 AI 챗봇을 한 화면에서 비교하고 사용하세요.**

[![Chrome Web Store](https://user-images.githubusercontent.com/64502893/231991498-8df6dd63-727c-41d0-916f-c90c15127de3.png)](https://chrome.google.com/webstore/detail/chathub-all-in-one-chatbo/iaakpnchhognanibcahlpcplchdfmgma?utm_source=github)

**현재 버전: v1.45.7** | [📖 문서](docs/) | [🐛 Issue](https://github.com/shimhaekwon/multiaichatting_ver1/issues)

</div>

---

## 📋 목차

- [✨ 주요 기능](#-주요-기능)
- [🤖 지원 AI 모델](#-지원-ai-모델)
- [📦 설치 방법](#-설치-방법)
- [🚀 빠른 시작](#-빠른-시작)
- [📚 문서](#-문서)
- [🔨 개발 환경](#-개발-환경)
- [📝 라이선스](#-라이선스)

---

## ✨ 주요 기능

### 핵심 기능
- **🔄 멀티 AI 동시 비교** — ChatGPT, Claude, Gemini 등 여러 AI를 한 화면에서 비교 가능
- **💬 실시간 스트리밍** — 각 AI의 응답을 실시간으로 수신
- **🌐 웹 접근** — 최신 정보 검색 및 분석 (모델별 지원)
- **🔍 단축키** — Alt+J (Windows) / Cmd+J (Mac)로 언제 어디서나 실행

### 데이터 관리
- **💾 로컬 저장** — 모든 대화 기록을 로컬 스토리지에 저장 (오프라인 접근 가능)
- **📥 내보내기/가져오기** — 대화 히스토리 및 설정 완벽 백업
- **🔗 공유** — Markdown으로 대화 내용 공유

### 사용자 경험
- **🎨 마크다운 + 코드 하이라이팅** — 복잡한 응답도 읽기 쉽게 포매팅
- **📚 프롬프트 라이브러리** — 커뮤니티 프롬프트 및 커스텀 프롬프트
- **🌙 다크 모드** — 눈 건강을 위한 테마 지원
- **🌍 다국어** — 13개 언어 지원

---

## 🤖 지원 AI 모델

| 분류 | 모델 | 설정 |
|------|------|------|
| **주요** | ChatGPT (Webapp/API) | 웹 또는 API 키 |
| | Claude (Webapp/API) | 웹 또는 API 키 |
| | Google Gemini | 웹사이트 접근 |
| | DeepSeek | 웹사이트 접근 |
| | Grok (X AI) | 웹사이트 접근 |
| **기타** | Perplexity.ai | 웹사이트 접근 |
| | Qianwen (알리바바) | 웹사이트 접근 |
| | Llama, Vicuna, ChatGLM | 로컬 모델 (필요시) |

> 💡 **Tip**: 웹사이트 접근은 자동으로 감지되며, API는 설정에서 키를 입력하면 됩니다.

---

## 📦 설치 방법

### Chrome Web Store (권장)
1. [Chrome Web Store 링크](https://chrome.google.com/webstore/detail/chathub-all-in-one-chatbo/iaakpnchhognanibcahlpcplchdfmgma)로 이동
2. **"Chrome에 추가"** 클릭
3. 완료!

### 소스에서 빌드

#### 사전 요구사항
- Node.js 18+ 
- Yarn 4.0+

#### 설치 및 빌드
```bash
# 저장소 클론
git clone https://github.com/shimhaekwon/multiaichatting_ver1.git
cd multiaichatting_ver1

# 의존성 설치
corepack enable
yarn install

# 빌드
yarn build

# dist 폴더가 생성됨
```

#### Chrome에 로드
1. Chrome: `chrome://extensions` 또는 Edge: `edge://extensions` 열기
2. **개발자 모드** 활성화 (우측 상단)
3. **"확장 프로그램 로드"** → `dist` 폴더 선택
4. 완료!

---

## 🚀 빠른 시작

### 첫 사용
1. **확장 설치** (위의 설치 방법 참고)
2. **Alt+J** (또는 Cmd+J) 눌러 ChatHub 앱 열기
3. **AI 선택** — 지원하는 AI 모델 중 선택
4. **채팅 시작** — 프롬프트 입력 후 엔터

### API 설정 (선택사항)
1. ChatHub 앱 → **⚙️ 설정**
2. **API 설정** 탭에서:
   - OpenAI API 키 (ChatGPT)
   - Anthropic API 키 (Claude)
   - 기타 필요한 키 입력
3. 저장

### 대화 관리
- **왼쪽 사이드바** — 대화 목록 및 기록
- **🗑️ 삭제** — 개별 또는 일괄 삭제
- **📥 내보내기** — Settings → Export Data로 모든 데이터 백업

---

## 📚 문서

자세한 사용법과 개발 가이드는 [docs/](docs/) 폴더를 참고하세요:

- **[10-기본.md](docs/10-기본.md)** — 설치, 기본 사용법, FAQ
- **[20-핵심.md](docs/20-핵심.md)** — 고급 기능, API 설정, 데이터 관리
- **[30-종합.md](docs/30-종합.md)** — 개발, 아키텍처, 확장 및 커스터마이징

---

## 🔨 개발 환경

### 기술 스택
- **프레임워크** — React 18 + TypeScript
- **빌드** — Vite + @crxjs/vite-plugin (Chrome 확장 최적화)
- **스타일** — Tailwind CSS + SCSS
- **상태 관리** — Jotai (원자 상태 관리)
- **라우팅** — TanStack Router
- **테스트** — Vitest (유닛 + 통합)
- **국제화** — i18next (다국어)

### 명령어

```bash
# 개발 서버 (핫 리로드)
yarn dev

# 프로덕션 빌드
yarn build

# 테스트 (한 번)
yarn test

# 테스트 (watch 모드)
yarn test:watch

# 린트 (TypeScript)
tsc --noEmit

# 포매팅 (Prettier)
yarn format
```

### 프로젝트 구조
```
src/
├── app/              # React 컴포넌트 및 페이지
├── background/       # Service Worker (백그라운드 프로세스)
├── content-script/   # 웹사이트 주입 스크립트
├── services/         # API 및 LLM 통신 로직
├── types/            # TypeScript 타입 정의
├── utils/            # 유틸리티 함수
└── assets/           # 이미지, 아이콘
```

---

## 📝 라이선스

이 프로젝트는 [MIT 라이선스](LICENSE)를 따릅니다.

---

## 🤝 기여

이슈 보고 및 Pull Request를 환영합니다!

1. Fork한 저장소 클론
2. 기능 브랜치 생성 (`git checkout -b feature/amazing-feature`)
3. 변경사항 커밋 (`git commit -m 'Add amazing feature'`)
4. 브랜치에 푸시 (`git push origin feature/amazing-feature`)
5. Pull Request 생성

---

## 📧 피드백

- **문제 보고** — [GitHub Issues](https://github.com/shimhaekwon/multiaichatting_ver1/issues)
- **기능 제안** — GitHub Issues (Feature Request)
- **이메일** — shimhaekwon.m2m@gmail.com

---

**Happy chatting! 🚀**
