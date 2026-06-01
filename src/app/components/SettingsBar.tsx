import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import { cx } from '~/utils'
import { maxRoundsAtom, tokenLimitAtom } from '~app/state/round'
import { MAX_ROUNDS_OPTIONS, TOKEN_LIMIT_OPTIONS } from '~app/consts'
import { RoundEngine } from '~app/hooks/use-round-engine'

interface Props {
  engine: RoundEngine
}

function SettingsBar({ engine }: Props) {
  const { t } = useTranslation()
  const [maxRounds, setMaxRounds] = useAtom(maxRoundsAtom)
  const [tokenLimit, setTokenLimit] = useAtom(tokenLimitAtom)
  const locked = engine.session !== null && engine.session.status !== 'IDLE'

  return (
    <div className="flex flex-row items-center gap-4 px-4 py-2 border-b border-primary-border">
      <div className="flex items-center gap-2">
        <span className="text-xs text-light-text">{t('roundLabel')}</span>
        {locked ? (
          <span className="text-sm font-medium">
            {engine.session?.currentRound ?? 0}/{engine.session?.maxRounds ?? maxRounds}
          </span>
        ) : (
          <select
            className="text-sm bg-secondary rounded px-2 py-1"
            value={maxRounds}
            onChange={(e) => setMaxRounds(Number(e.target.value))}
          >
            {MAX_ROUNDS_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-light-text">{t('tokenLabel')}</span>
        {locked ? (
          <span className="text-sm font-medium">{engine.session?.tokenLimit ?? tokenLimit}</span>
        ) : (
          <select
            className="text-sm bg-secondary rounded px-2 py-1"
            value={tokenLimit}
            onChange={(e) => setTokenLimit(Number(e.target.value))}
          >
            {TOKEN_LIMIT_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}
      </div>
      {locked && engine.session && (
        <>
          <div className="flex items-center gap-1">
            {Array.from({ length: engine.session.maxRounds }).map((_, i) => (
              <span
                key={i}
                className={cx('w-2 h-2 rounded-full', i < engine.session!.currentRound ? 'bg-green-500' : 'bg-secondary')}
              />
            ))}
          </div>
          <button className="ml-auto text-xs text-light-text hover:text-red-500" onClick={engine.reset}>
            {t('sessionEnd')}
          </button>
        </>
      )}
    </div>
  )
}

export default SettingsBar
