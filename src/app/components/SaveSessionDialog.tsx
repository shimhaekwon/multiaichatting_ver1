import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RoundSession } from '~types/round'
import { BotId } from '~app/bots'
import { CHATBOTS } from '~app/consts'
import { buildLlmMarkdown, buildSummaryMarkdown, saveSessionMarkdown } from '~app/utils/md-export'
import Button from './Button'
import Dialog from './Dialog'

interface Props {
  session: RoundSession
  onClose: () => void
}

function SaveSessionDialog({ session, onClose }: Props) {
  const { t } = useTranslation()
  const allBotIds = session.slots.map((s) => s.botId)
  const [checked, setChecked] = useState<BotId[]>(allBotIds)
  const [includeSummary, setIncludeSummary] = useState(true)
  const [saving, setSaving] = useState(false)

  const toggleBot = (botId: BotId) => {
    setChecked((prev) => (prev.includes(botId) ? prev.filter((b) => b !== botId) : [...prev, botId]))
  }

  const handleSave = async () => {
    if (checked.length === 0 && !includeSummary) return
    setSaving(true)
    await saveSessionMarkdown(session, checked, includeSummary)
    setSaving(false)
    onClose()
  }

  return (
    <Dialog title={t('brainstormDone')} open={true} onClose={onClose}>
      <div className="p-4 w-[400px] flex flex-col gap-3">
        <p className="text-sm text-primary-text">{t('selectFiles')}</p>
        <div className="flex flex-col gap-1 max-h-[200px] overflow-y-auto">
          {allBotIds.map((botId) => {
            const md = buildLlmMarkdown(session, botId)
            const size = new Blob([md]).size
            return (
              <label key={botId} className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={checked.includes(botId)}
                  onChange={() => toggleBot(botId)}
                />
                <img src={CHATBOTS[botId].avatar} className="w-4 h-4 object-contain rounded-sm" />
                <span className="grow">{CHATBOTS[botId].name}</span>
                <span className="text-xs text-light-text">{(size / 1024).toFixed(1)} KB</span>
              </label>
            )
          })}
          <label className="flex items-center gap-2 text-sm cursor-pointer mt-1">
            <input
              type="checkbox"
              className="rounded"
              checked={includeSummary}
              onChange={() => setIncludeSummary((p) => !p)}
            />
            <span>summary.md</span>
            <span className="text-xs text-light-text">
              {`(${(new Blob([buildSummaryMarkdown(session)]).size / 1024).toFixed(1)} KB)`}
            </span>
          </label>
        </div>
        <div className="flex justify-end gap-2 mt-2">
          <Button text={t('cancel')} onClick={onClose} disabled={saving} />
          <Button
            text={t('saveAll')}
            color="primary"
            onClick={handleSave}
            isLoading={saving}
            disabled={saving || (checked.length === 0 && !includeSummary)}
          />
        </div>
      </div>
    </Dialog>
  )
}

export default SaveSessionDialog
