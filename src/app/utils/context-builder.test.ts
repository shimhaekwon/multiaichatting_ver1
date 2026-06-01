import { describe, it, expect } from 'vitest'
import {
  buildContextForLlm,
  composePrompt,
  serializeOthersYaml,
  tokenLimitInstruction,
  approxTokens,
} from './context-builder'
import type { RoundRecord, RoundResponse, ResponseStatus } from '~types/round'

// --- 헬퍼 ---
const resp = (content: string, status: ResponseStatus = 'completed'): RoundResponse => ({
  content,
  tokens: approxTokens(content),
  status,
  timestamp: 1,
})

const prevRound = (responses: RoundRecord['responses']): RoundRecord => ({
  round: 1,
  requestedAt: 0,
  userPrompt: 'q1',
  responses,
})

const PARTS = ['chatgpt', 'claude', 'gemini'] as const

describe('tokenLimitInstruction (FR-02)', () => {
  it('토큰 한도 soft 지시문을 부가한다', () => {
    expect(tokenLimitInstruction(1000)).toBe('\n\n(응답은 약 1000 토큰 이내로 간결하게 작성해 주세요.)')
  })
})

describe('buildContextForLlm', () => {
  it('FR-14-1: 1라운드(이전 라운드 없음)는 null — 빈 context 생략', () => {
    expect(buildContextForLlm('chatgpt', undefined, 1, 'q', [...PARTS])).toBeNull()
  })

  it('FR-03: self-exclusion — 자기 응답은 빼고 타 LLM만 주입', () => {
    const prev = prevRound({ chatgpt: resp('gpt답'), claude: resp('claude답'), gemini: resp('gemini답') })
    const ctx = buildContextForLlm('chatgpt', prev, 2, 'q2', [...PARTS])
    expect(ctx).not.toBeNull()
    expect(Object.keys(ctx!.others).sort()).toEqual(['claude', 'gemini'])
    expect(ctx!.others.chatgpt).toBeUndefined()
    expect(ctx!.roundNo).toBe(2)
  })

  it('완료·내용 있는 응답만 — error/빈응답 제외', () => {
    const prev = prevRound({
      chatgpt: resp('gpt답'),
      claude: resp('', 'completed'), // 빈 내용 → 제외
      gemini: resp('실패', 'error'), // error → 제외
    })
    const ctx = buildContextForLlm('claude', prev, 2, 'q2', [...PARTS])
    expect(Object.keys(ctx!.others)).toEqual(['chatgpt'])
  })

  it('B1: participants에 없는(swap 이탈) LLM 응답은 제외', () => {
    const prev = prevRound({ chatgpt: resp('gpt답'), deepseek: resp('ds답') })
    const ctx = buildContextForLlm('chatgpt', prev, 2, 'q2', [...PARTS])
    // chatgpt(self)·deepseek(미참여) 모두 제외 → others 없음 → null
    expect(ctx).toBeNull()
  })

  it('타 응답이 모두 제외되면 null', () => {
    const prev = prevRound({ chatgpt: resp('gpt답') })
    expect(buildContextForLlm('chatgpt', prev, 2, 'q2', [...PARTS])).toBeNull()
  })
})

describe('composePrompt', () => {
  it('라운드 표시: 토큰 지시문 바로 뒤에 (N라운드 요청)', () => {
    const p = composePrompt('질문', null, 1000, 3)
    expect(p).toContain('(응답은 약 1000 토큰 이내로 간결하게 작성해 주세요.)')
    expect(p.endsWith('\n(3라운드 요청)')).toBe(true)
  })

  it('ctx 없으면 userPrompt + 지시문 + 라운드표시', () => {
    const p = composePrompt('질문', null, 1000, 1)
    expect(p).toBe('질문\n\n(응답은 약 1000 토큰 이내로 간결하게 작성해 주세요.)\n(1라운드 요청)')
  })

  it('ctx 있으면 [이전 라운드 다른 AI 의견] YAML 주입 + 라운드표시', () => {
    const ctx = { roundNo: 2, userPrompt: '질문', others: { claude: 'claude답' } }
    const p = composePrompt('질문', ctx, 1000, 2)
    expect(p).toContain('[이전 라운드 다른 AI 의견]')
    expect(p).toContain('claude')
    expect(p).toContain('claude답')
    expect(p.endsWith('\n(2라운드 요청)')).toBe(true)
  })
})

describe('serializeOthersYaml (FR-03b)', () => {
  it('key=botId 소문자 YAML', () => {
    const y = serializeOthersYaml({ claude: 'a', gemini: 'b' })
    expect(y).toContain('claude:')
    expect(y).toContain('gemini:')
  })
})

describe('approxTokens', () => {
  it('빈 문자열은 0', () => {
    expect(approxTokens('')).toBe(0)
  })
  it('내용이 있으면 양수', () => {
    expect(approxTokens('hello world 안녕')).toBeGreaterThan(0)
  })
})
