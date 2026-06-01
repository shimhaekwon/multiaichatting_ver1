import { BotId } from '~app/bots'

export type RoundStatus = 'IDLE' | 'ROUND_ACTIVE' | 'WAITING' | 'ROUND_COMPLETE' | 'STOPPED' | 'DONE'

export type ResponseStatus = 'waiting' | 'completed' | 'stopped' | 'error'

export interface RoundResponse {
  content: string
  tokens: number
  status: ResponseStatus
  timestamp: number | null
}

export interface RoundRecord {
  round: number
  requestedAt: number
  userPrompt: string
  responses: Partial<Record<BotId, RoundResponse>>
}

export interface Slot {
  slot: number
  botId: BotId
}

export interface RoundSession {
  id: string
  createdAt: number
  status: RoundStatus
  currentRound: number
  maxRounds: number
  tokenLimit: number
  slots: Slot[]
  history: RoundRecord[]
}

export interface SecretChat {
  targetLlm: BotId
  messages: { role: 'user' | 'assistant'; content: string }[]
  tokenCount: number // 사용량 표시용(정보) — 전송을 막는 예산 게이트 아님
}
