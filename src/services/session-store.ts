import { RoundSession } from '~types/round'

export async function persistRoundSnapshot(session: RoundSession): Promise<void> {
  await chrome.storage.session.set({ [`lastRound_${session.id}`]: session })
  await chrome.storage.local.set({ lastSessionId: session.id })
}

export async function loadRoundSnapshot(): Promise<RoundSession | null> {
  const { lastSessionId } = await chrome.storage.local.get('lastSessionId')
  if (!lastSessionId) return null
  const got = await chrome.storage.session.get(`lastRound_${lastSessionId}`)
  const session = (got[`lastRound_${lastSessionId}`] as RoundSession) ?? null
  if (session && session.status === 'WAITING') {
    session.status = 'STOPPED'
  }
  return session
}

export async function clearRoundSnapshot(sessionId: string): Promise<void> {
  await chrome.storage.session.remove(`lastRound_${sessionId}`)
  await chrome.storage.local.remove('lastSessionId')
}
