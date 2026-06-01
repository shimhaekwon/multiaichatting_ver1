import { atom } from 'jotai'
import { atomWithImmer } from 'jotai-immer'
import { atomWithStorage } from 'jotai/utils'
import { BotId } from '~app/bots'
import { RoundSession, SecretChat } from '~types/round'

export const selectedLLMsAtom = atomWithStorage<BotId[]>('selectedLLMs', ['chatgpt', 'claude', 'gemini'])

export const maxRoundsAtom = atomWithStorage<number>('maxRounds', 5)

export const tokenLimitAtom = atomWithStorage<number>('tokenLimit', 1000)

export const roundSessionAtom = atomWithImmer<RoundSession | null>(null)

export const secretChatAtom = atomWithImmer<SecretChat | null>(null)
