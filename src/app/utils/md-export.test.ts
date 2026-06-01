import { describe, it, expect } from 'vitest'
import { buildLlmMarkdown, buildSummaryMarkdown } from './md-export'
import type { RoundSession, RoundResponse, ResponseStatus } from '~types/round'

const resp = (content: string, status: ResponseStatus = 'completed'): RoundResponse => ({
  content,
  tokens: 1,
  status,
  timestamp: 1,
})

// 2라운드 · chatgpt+claude. 2R 에서 claude 는 미응답(error).
const session: RoundSession = {
  id: 's1',
  createdAt: 1000,
  status: 'DONE',
  currentRound: 2,
  maxRounds: 3,
  tokenLimit: 1000,
  slots: [
    { slot: 0, botId: 'chatgpt' },
    { slot: 1, botId: 'claude' },
  ],
  history: [
    {
      round: 1,
      requestedAt: 0,
      userPrompt: '주제질문',
      responses: { chatgpt: resp('gpt 1R답'), claude: resp('claude 1R답') },
    },
    {
      round: 2,
      requestedAt: 0,
      userPrompt: '2R질문',
      responses: { chatgpt: resp('gpt 2R답'), claude: resp('', 'error') },
    },
  ],
}

describe('buildLlmMarkdown (FR-12)', () => {
  const md = buildLlmMarkdown(session, 'chatgpt')

  it('헤더 = 봇 이름 + 라운드 진행', () => {
    expect(md).toContain('# ChatGPT — 브레인스토밍 기록')
    expect(md).toContain('라운드: 2/3')
  })

  it('단일 봇 흐름 — 자기 Request/Response 만(라운드별)', () => {
    expect(md).toContain('## Round 1 — Request')
    expect(md).toContain('주제질문')
    expect(md).toContain('## Round 1 — Response')
    expect(md).toContain('gpt 1R답')
    expect(md).toContain('## Round 2 — Response')
    expect(md).toContain('gpt 2R답')
  })

  it('2R Request 에 self-exclusion 으로 타 LLM(=Claude) 직전 응답 주입, 자기(ChatGPT) 제외', () => {
    expect(md).toContain('## Round 2 — Request (+ 타 LLM 응답)')
    expect(md).toContain('[이전 라운드 다른 AI 의견]')
    expect(md).toContain('- Claude: claude 1R답')
    expect(md).not.toContain('- ChatGPT:') // 자기 응답은 자기 md 의 context 에 안 들어감
  })

  it('미응답 봇 md 는 Response 에 _(응답 없음)_', () => {
    const claudeMd = buildLlmMarkdown(session, 'claude')
    // claude 2R 은 error → 응답 없음
    const r2 = claudeMd.split('## Round 2 — Response')[1] ?? ''
    expect(r2).toContain('_(응답 없음)_')
  })
})

describe('buildSummaryMarkdown (FR-13)', () => {
  const md = buildSummaryMarkdown(session)

  it('헤더 + 참여 LLM 수 + 주제', () => {
    expect(md).toContain('# 브레인스토밍 결과 정리')
    expect(md).toContain('참여 LLM: 2종')
    expect(md).toContain('라운드: 2/3')
    expect(md).toContain('## 주제 (Round 1 Request)')
    expect(md).toContain('주제질문')
  })

  it('라운드별 전원 응답 합본 — 각 라운드에 모든 참여 봇 섹션', () => {
    expect(md).toContain('## Round 1')
    expect(md).toContain('## Round 2')
    expect(md).toContain('#### ChatGPT')
    expect(md).toContain('#### Claude')
    expect(md).toContain('gpt 1R답')
    expect(md).toContain('claude 1R답')
    expect(md).toContain('gpt 2R답')
  })

  it('미응답 봇은 summary 에 _(응답 없음)_', () => {
    // claude 2R 미응답
    expect(md).toContain('_(응답 없음)_')
  })
})
