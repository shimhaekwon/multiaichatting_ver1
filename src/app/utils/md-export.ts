import { CHATBOTS } from '~app/consts'
import type { BotId } from '~app/bots'
import type { RoundSession } from '~types/round'
import { buildContextForLlm } from '~app/utils/context-builder'

async function download(filename: string, md: string): Promise<void> {
  const blob = new Blob([md], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  try {
    await chrome.downloads.download({ url, filename, saveAs: false })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function buildLlmMarkdown(session: RoundSession, botId: BotId): string {
  const botName = CHATBOTS[botId].name
  const participantBotIds = session.slots.map((s) => s.botId)
  const lines: string[] = []
  lines.push(`# ${botName} — 브레인스토밍 기록`)
  lines.push(`> 세션: ${session.createdAt} | 라운드: ${session.history.length}/${session.maxRounds}`)
  lines.push('')

  for (const record of session.history) {
    const isFirstRound = record.round === 1
    const prevRecord = !isFirstRound ? session.history[record.round - 2] : undefined

    lines.push(`## Round ${record.round} — Request${!isFirstRound ? ' (+ 타 LLM 응답)' : ''}`)
    lines.push('')

    if (!isFirstRound && prevRecord) {
      const ctx = buildContextForLlm(botId, prevRecord, record.round, '', participantBotIds)
      if (ctx && Object.keys(ctx.others).length > 0) {
        lines.push('[이전 라운드 다른 AI 의견]')
        for (const [otherId, content] of Object.entries(ctx.others)) {
          const name = CHATBOTS[otherId as BotId]?.name ?? otherId
          lines.push(content ? `- ${name}: ${content}` : `- ${name}: _(응답 없음)_`)
        }
        lines.push('')
      }
    }

    lines.push(record.userPrompt)
    lines.push('')
    lines.push(`## Round ${record.round} — Response`)
    lines.push('')
    const resp = record.responses[botId]
    if (resp?.status === 'completed' && resp.content) {
      lines.push(resp.content)
    } else {
      lines.push('_(응답 없음)_')
    }
    lines.push('')
    lines.push('---')
    lines.push('')
  }

  return lines.join('\n')
}

export function buildSummaryMarkdown(session: RoundSession): string {
  const lines: string[] = []
  lines.push('# 브레인스토밍 결과 정리')
  lines.push(
    `> 세션: ${session.createdAt} | 참여 LLM: ${session.slots.length}종 | 라운드: ${session.history.length}/${session.maxRounds}`,
  )

  if (session.history[0]) {
    lines.push('')
    lines.push('## 주제 (Round 1 Request)')
    lines.push(session.history[0].userPrompt)
  }

  for (const record of session.history) {
    lines.push('')
    lines.push(`## Round ${record.round}`)
    lines.push('### Request')
    lines.push(record.userPrompt)
    lines.push('')
    lines.push('### Responses')

    for (const slot of session.slots) {
      lines.push(`#### ${CHATBOTS[slot.botId].name}`)
      const resp = record.responses[slot.botId]
      if (resp?.status === 'completed' && resp.content) {
        lines.push(resp.content)
      } else {
        lines.push('_(응답 없음)_')
      }
      lines.push('')
    }
  }

  return lines.join('\n')
}

export async function saveSessionMarkdown(
  session: RoundSession,
  fileBotIds: BotId[],
  includeSummary: boolean,
): Promise<void> {
  const tasks: Promise<void>[] = []
  for (const botId of fileBotIds) {
    tasks.push(download(`${botId}.md`, buildLlmMarkdown(session, botId)))
  }
  if (includeSummary) {
    tasks.push(download('summary.md', buildSummaryMarkdown(session)))
  }
  await Promise.all(tasks)
}
