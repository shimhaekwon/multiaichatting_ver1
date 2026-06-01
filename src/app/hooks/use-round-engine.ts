import { useMemo } from 'react'
import { useStore, useAtomValue, useSetAtom } from 'jotai'
import { customAlphabet } from 'nanoid'
import { useChat } from '~app/hooks/use-chat'
import { chatFamily } from '~app/state'
import { selectedLLMsAtom, maxRoundsAtom, tokenLimitAtom, roundSessionAtom, secretChatAtom } from '~app/state/round'
import { BotId } from '~app/bots'
import { RoundSession, RoundRecord } from '~types/round'
import { buildContextForLlm, composePrompt, approxTokens } from '~app/utils/context-builder'
import { persistRoundSnapshot, clearRoundSnapshot } from '~services/session-store'

const nano6 = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 6)

function genId(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}-${nano6()}`
}

function padTo6(selected: BotId[]): BotId[] {
  return [...selected, ...Array(6 - selected.length).fill(selected[0] ?? 'chatgpt')]
}

export interface RoundEngine {
  session: RoundSession | null
  slots: { slot: number; botId: BotId; chat: ReturnType<typeof useChat> }[]
  generating: boolean
  start: (maxRounds?: number, tokenLimit?: number) => void
  sendPrompt: (userPrompt: string) => Promise<void>
  nextRound: (userPrompt: string) => Promise<void>
  stop: () => void
  resume: () => void
  endSession: () => void
  reset: () => void
  swap: (slotIndex: number, newBotId: BotId) => void
}

export function useRoundEngine(): RoundEngine {
  const store = useStore()
  const setRoundSession = useSetAtom(roundSessionAtom)
  const setSecretChat = useSetAtom(secretChatAtom)

  const selected = useAtomValue(selectedLLMsAtom)
  const ids = padTo6(selected)
  const c0 = useChat(ids[0])
  const c1 = useChat(ids[1])
  const c2 = useChat(ids[2])
  const c3 = useChat(ids[3])
  const c4 = useChat(ids[4])
  const c5 = useChat(ids[5])
  const allChats = [c0, c1, c2, c3, c4, c5]

  const slots = useMemo(
    () => selected.map((botId: BotId, i: number) => ({ slot: i, botId, chat: allChats[i] })),
    [selected, ...allChats],
  )

  const session = useAtomValue(roundSessionAtom)

  const generating = useMemo(() => slots.some((s) => s.chat.generating), [slots])

  return useMemo(() => {
    function start(maxRounds?: number, tokenLimit?: number) {
      setRoundSession({
        id: genId(),
        createdAt: Date.now(),
        status: 'ROUND_ACTIVE',
        currentRound: 0,
        maxRounds: maxRounds ?? store.get(maxRoundsAtom),
        tokenLimit: tokenLimit ?? store.get(tokenLimitAtom),
        slots: slots.map((s) => ({ slot: s.slot, botId: s.botId })),
        history: [],
      })
    }

    async function sendPrompt(userPrompt: string) {
      const s0 = store.get(roundSessionAtom)
      if (!s0 || (s0.status !== 'ROUND_ACTIVE' && s0.status !== 'ROUND_COMPLETE')) return
      const roundNo = s0.currentRound + 1
      const tokenLimit = s0.tokenLimit
      const prev: RoundRecord | undefined = s0.history[s0.history.length - 1]
      const participantBotIds = slots.map((s) => s.botId)
      const requestedAt = Date.now()
      setRoundSession((d) => {
        if (!d) return
        d.status = 'WAITING'
        d.currentRound = roundNo
      })

      const completedNaturally = new Set<BotId>()
      const completedAt = new Map<BotId, number>()
      await Promise.all(
        slots.map(async (s) => {
          const ctx = buildContextForLlm(s.botId, prev, roundNo, userPrompt, participantBotIds)
          const full = composePrompt(userPrompt, ctx, tokenLimit, roundNo)
          await s.chat.sendMessage(full)
          completedAt.set(s.botId, Date.now())
          if (store.get(roundSessionAtom)?.status !== 'STOPPED') completedNaturally.add(s.botId)
        }),
      )

      const responses: RoundRecord['responses'] = {}
      for (const s of slots) {
        const msgs = store.get(chatFamily({ botId: s.botId, page: 'singleton' })).messages
        const last = msgs.filter((m) => m.author === s.botId).at(-1)
        const errored = !!last?.error
        const completed = !errored && completedNaturally.has(s.botId)
        const respStatus: 'completed' | 'stopped' | 'error' = errored ? 'error' : completed ? 'completed' : 'stopped'
        responses[s.botId] = {
          content: completed ? last?.text ?? '' : '',
          tokens: approxTokens(completed ? last?.text ?? '' : ''),
          status: respStatus,
          timestamp: completedAt.get(s.botId) ?? null,
        }
      }

      const stopped = store.get(roundSessionAtom)?.status === 'STOPPED'
      setRoundSession((d) => {
        if (!d) return
        d.history.push({ round: roundNo, requestedAt, userPrompt, responses })
        if (!stopped) {
          d.status = roundNo >= d.maxRounds ? 'DONE' : 'ROUND_COMPLETE'
        }
      })
      await persistRoundSnapshot(store.get(roundSessionAtom)!)
    }

    const nextRound = sendPrompt

    function stop() {
      slots.forEach((s) => s.chat.stopGenerating())
      setRoundSession((d) => {
        if (!d) return
        d.status = 'STOPPED'
      })
    }

    function resume() {
      setRoundSession((d: RoundSession | null) => {
        if (d?.status === 'STOPPED') d.status = 'ROUND_ACTIVE'
      })
    }

    function endSession() {
      const id = store.get(roundSessionAtom)?.id
      setRoundSession((d: RoundSession | null) => {
        if (d) d.status = 'DONE'
      })
      if (id) clearRoundSnapshot(id)
      setSecretChat(null)
    }

    // 완전 초기화 — 저장 없이 새 대화/완전 종료. 세션 비우고 셀 메시지·스냅샷 제거 → IDLE 화면
    function reset() {
      const id = store.get(roundSessionAtom)?.id
      slots.forEach((s) => {
        s.chat.stopGenerating() // 진행 중이면 중단
        s.chat.resetConversation()
      })
      setRoundSession(null)
      if (id) clearRoundSnapshot(id)
      setSecretChat(null)
    }

    function swap(slotIndex: number, newBotId: BotId) {
      if (store.get(roundSessionAtom)?.status === 'WAITING') return
      const prev: BotId[] = store.get(selectedLLMsAtom)
      if (prev.includes(newBotId)) return
      const next: BotId[] = prev.map((b: BotId, i: number) => (i === slotIndex ? newBotId : b))
      store.set(selectedLLMsAtom as any, next)
      setRoundSession((d: RoundSession | null) => {
        if (d && !d.slots.some((sl) => sl.botId === newBotId)) {
          const sl = d.slots.find((sl) => sl.slot === slotIndex)
          if (sl) sl.botId = newBotId
        }
      })
    }

    return {
      session,
      slots,
      generating,
      start,
      sendPrompt,
      nextRound,
      stop,
      resume,
      endSession,
      reset,
      swap,
    }
  }, [session, slots, generating, store, setRoundSession, setSecretChat])
}
