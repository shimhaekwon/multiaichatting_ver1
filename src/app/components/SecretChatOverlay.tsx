import { useRef, useState } from 'react'
import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import { secretChatAtom } from '~app/state/round'
import { createBotInstance, BotId } from '~app/bots'
import { CHATBOTS } from '~app/consts'
import { tokenLimitInstruction, approxTokens } from '~app/utils/context-builder'
import Button from './Button'
import Dialog from './Dialog'

function SecretChatOverlay() {
  const { t } = useTranslation()
  const [secret, setSecret] = useAtom(secretChatAtom)
  const botRef = useRef<{ llm: BotId; bot: ReturnType<typeof createBotInstance> } | null>(null)
  const acRef = useRef<AbortController | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [sending, setSending] = useState(false)

  const secretData = secret
  if (!secretData) return null

  const { targetLlm, messages, tokenCount } = secretData
  const tokenRemaining = secretData.tokenLimit - tokenCount
  const canSend = inputValue.trim() && !sending && tokenRemaining > approxTokens(inputValue)

  // [B2] targetLlm이 바뀌면(다른 셀 🔒 연속 열기) 봇 인스턴스 재생성 — 이전 LLM 봇 재사용 방지
  if (!botRef.current || botRef.current.llm !== targetLlm) {
    botRef.current = { llm: targetLlm, bot: createBotInstance(targetLlm) }
  }

  // [U-1] 일반 함수 — early-return(secretData 없음) 뒤에 위치하므로 훅(useCallback)이면 규칙 위반
  const sendSecret = async () => {
    const text = inputValue.trim()
    if (!text || !canSend || !botRef.current) return
    setInputValue('')
    setSending(true)
    acRef.current?.abort() // [B3] 이전 진행 중 요청 정리
    const ac = new AbortController()
    acRef.current = ac
    setSecret((d) => {
      if (!d) return
      d.messages.push({ role: 'user' as const, content: text }, { role: 'assistant' as const, content: '' })
      d.tokenCount += approxTokens(text)
    })
    const full = text + tokenLimitInstruction(secretData.tokenLimit)
    try {
      const gen = await botRef.current.bot.sendMessage({ prompt: full, signal: ac.signal })
      for await (const ans of gen) {
        setSecret((d) => {
          if (d) d.messages[d.messages.length - 1].content = ans.text
        })
      }
    } finally {
      setSecret((d) => {
        if (d) d.tokenCount += approxTokens(d.messages[d.messages.length - 1].content)
      })
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (canSend) sendSecret()
    }
  }

  return (
    <Dialog
      title={t('secretChatTitle', { name: CHATBOTS[targetLlm]?.name })}
      open={true}
      onClose={() => {
        acRef.current?.abort() // [B3] 닫을 때 진행 중 요청 취소
        acRef.current = null
        setSecret(null)
        botRef.current = null
      }}
    >
      <div className="p-4 w-[500px] max-h-[500px] flex flex-col gap-3">
        <p className="text-xs text-red-500">{t('secretNotSaved')}</p>
        <div className="flex flex-col gap-2 overflow-y-auto max-h-[300px] min-h-[100px]">
          {messages.map((msg, i) => (
            <div key={i} className={`text-sm ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
              <span className="bg-secondary rounded px-2 py-1 inline-block max-w-[80%] break-words">
                {msg.content || (msg.role === 'assistant' && sending ? '...' : '')}
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            className="grow bg-secondary rounded px-2 py-1 text-sm outline-none"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending}
            autoFocus
          />
          <span className="text-xs text-light-text shrink-0">{t('secretTokenCounter', { n: tokenCount })}</span>
          <Button text={t('send')} color="primary" onClick={sendSecret} disabled={!canSend} />
        </div>
      </div>
    </Dialog>
  )
}

export default SecretChatOverlay
