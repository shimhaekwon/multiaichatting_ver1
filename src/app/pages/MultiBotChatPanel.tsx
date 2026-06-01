import { FC, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSetAtom, useStore } from 'jotai'
import { cx } from '~/utils'
import ChatMessageInput from '~app/components/Chat/ChatMessageInput'
import ConversationPanel from '~app/components/Chat/ConversationPanel'
import RoundActionButton from '~app/components/RoundActionButton'
import SaveSessionDialog from '~app/components/SaveSessionDialog'
import SecretChatOverlay from '~app/components/SecretChatOverlay'
import SettingsBar from '~app/components/SettingsBar'
import { useRoundEngine } from '~app/hooks/use-round-engine'
import { roundSessionAtom } from '~app/state/round'
import { chatFamily } from '~app/state'
import { loadRoundSnapshot } from '~services/session-store'
import { BotId } from '~app/bots'
import { CellStatus } from '~app/components/CellStatusBadge'
import { ChatMessageModel } from '~types'
import { uuid } from '~utils'

function gridCols(n: number): string {
  switch (n) {
    case 1:
      return 'grid-cols-1'
    case 2:
      return 'grid-cols-2'
    case 3:
      return 'grid-cols-3'
    case 4:
      return 'grid-cols-2'
    default:
      return 'grid-cols-3'
  }
}

const RoundPanel: FC = () => {
  const { t } = useTranslation()
  const engine = useRoundEngine()
  const store = useStore()
  const setRoundSession = useSetAtom(roundSessionAtom)
  const [showSave, setShowSave] = useState(false)

  const lastRecord = engine.session?.history.at(-1)

  const getCellStatus = (botId: BotId): CellStatus => {
    if (!engine.session) return 'idle'
    if (engine.session.status === 'WAITING') return 'waiting'
    const resp = lastRecord?.responses[botId]
    if (!resp) return 'idle'
    if (resp.status === 'completed') return 'completed'
    if (resp.status === 'stopped') return 'stopped'
    if (resp.status === 'error') return 'error'
    return 'idle'
  }

  const handleSubmit = (value: string) => {
    if (!engine.session) engine.start()
    engine.sendPrompt(value)
  }

  const inputDisabled = engine.session?.status === 'WAITING' || engine.session?.status === 'DONE'

  useEffect(() => {
    if (engine.session?.status === 'DONE') setShowSave(true)
  }, [engine.session?.status])

  useEffect(() => {
    loadRoundSnapshot().then((snapshot) => {
      if (!snapshot) return
      setRoundSession(snapshot)
      for (const slot of snapshot.slots) {
        const botMsgs: ChatMessageModel[] = []
        for (const record of snapshot.history) {
          botMsgs.push({ id: uuid(), text: record.userPrompt, author: 'user' })
          const resp = record.responses[slot.botId]
          if (resp?.content) {
            botMsgs.push({ id: uuid(), text: resp.content, author: slot.botId })
          }
        }
        if (botMsgs.length > 0) {
          const atom = chatFamily({ botId: slot.botId, page: 'singleton' })
          store.set(atom, { ...store.get(atom), messages: botMsgs })
        }
      }
    })
  }, [])

  return (
    <div className="flex flex-col overflow-hidden h-full">
      <SettingsBar engine={engine} />
      {engine.session?.status === 'STOPPED' && (
        <div className="px-4 py-1 text-xs text-red-500 bg-red-500 bg-opacity-10">{t('stoppedBanner')}</div>
      )}
      <div className={cx('grid overflow-hidden grow auto-rows-fr gap-2 mb-2', gridCols(engine.slots.length))}>
        {engine.slots.map((s) => (
          <ConversationPanel
            key={`${s.botId}-${s.slot}`}
            botId={s.botId}
            bot={s.chat.bot}
            messages={s.chat.messages}
            onUserSendMessage={(input) => s.chat.sendMessage(input)}
            generating={s.chat.generating}
            stopGenerating={s.chat.stopGenerating}
            mode="compact"
            resetConversation={s.chat.resetConversation}
            cellStatus={getCellStatus(s.botId)}
            cellRequestedAt={lastRecord?.requestedAt ?? null}
            cellCompletedAt={lastRecord?.responses[s.botId]?.timestamp ?? null}
            onSwitchBot={(b) => engine.swap(s.slot, b)}
          />
        ))}
      </div>
      <div className="flex flex-row gap-3">
        <ChatMessageInput
          mode="full"
          className="rounded-2xl bg-primary-background px-4 py-2 grow"
          disabled={inputDisabled}
          onSubmit={handleSubmit}
          actionButton={<RoundActionButton engine={engine} onOpenSave={() => setShowSave(true)} />}
          autoFocus
        />
      </div>
      {showSave && engine.session && <SaveSessionDialog session={engine.session} onClose={() => setShowSave(false)} />}
      <SecretChatOverlay />
    </div>
  )
}

const MultiBotChatPanel = () => {
  return <RoundPanel />
}

const MultiBotChatPanelPage: FC = () => {
  return (
    <Suspense>
      <MultiBotChatPanel />
    </Suspense>
  )
}

export default MultiBotChatPanelPage
