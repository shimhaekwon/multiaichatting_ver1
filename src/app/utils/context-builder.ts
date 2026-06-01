import { stringify as yamlStringify } from 'yaml'
import GPT3Tokenizer from 'gpt3-tokenizer'
import type { BotId } from '~app/bots'
import type { RoundRecord } from '~types/round'

export interface LlmContext {
  roundNo: number
  userPrompt: string
  others: Record<string, string>
}

export function buildContextForLlm(
  targetLlm: BotId,
  prevRound: RoundRecord | undefined,
  nextRoundNo: number,
  userPrompt: string,
  participants: BotId[],
): LlmContext | null {
  // [B4] 1R(이전 라운드 없음)은 타 LLM 응답이 아직 없으므로 context 블록 자체를 생략한다.
  // (빈 'claude: ""' 를 주입하면 LLM이 '의견 없음'을 오해해 이상 반응하던 문제 방지)
  if (!prevRound) return null
  const others: Record<string, string> = {}
  for (const [llm, resp] of Object.entries(prevRound.responses)) {
    // [B1] 현재 참여(participants) LLM만 — swap으로 빠진 과거 라운드 LLM 응답이 섞이는 것 방지
    if (
      llm !== targetLlm &&
      participants.includes(llm as BotId) &&
      resp &&
      resp.status === 'completed' &&
      resp.content
    ) {
      others[llm] = resp.content
    }
  }
  if (Object.keys(others).length === 0) return null
  return { roundNo: nextRoundNo, userPrompt, others }
}

export function serializeOthersYaml(others: Record<string, string>): string {
  return yamlStringify(others)
}

export function tokenLimitInstruction(tokenLimit: number): string {
  return `\n\n(응답은 약 ${tokenLimit} 토큰 이내로 간결하게 작성해 주세요.)`
}

export function composePrompt(
  userPrompt: string,
  ctx: LlmContext | null,
  tokenLimit: number,
  roundNo: number,
): string {
  let p = userPrompt
  if (ctx && Object.keys(ctx.others).length) {
    p += `\n\n[이전 라운드 다른 AI 의견]\n` + serializeOthersYaml(ctx.others)
  }
  p += tokenLimitInstruction(tokenLimit)
  p += `\n(${roundNo}라운드 요청)` // 토큰 지시문 바로 뒤에 현재 요청이 몇 라운드인지 표시
  return p
}

const Ctor = (GPT3Tokenizer as any).default ?? GPT3Tokenizer
let _tk: GPT3Tokenizer | null = null

export function approxTokens(text: string): number {
  if (!text) return 0
  try {
    const tk = _tk ?? (_tk = new Ctor({ type: 'gpt3' }))
    return tk.encode(text).bpe.length
  } catch {
    return Math.ceil(text.length / 2)
  }
}
