import { FC } from 'react'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { cx } from '~/utils'

type CellStatus = 'idle' | 'waiting' | 'completed' | 'stopped' | 'error'

interface Props {
  status: CellStatus
  requestedAt?: number | null
  completedAt?: number | null
}

const fmt = (ts?: number | null) => (ts ? dayjs(ts).format('YYYY-MM-DD HH:mm:ss') : null)

const STATUS_MAP: Record<CellStatus, { color: string; labelKey: string }> = {
  idle: { color: 'bg-gray-500', labelKey: 'notParticipating' },
  waiting: { color: 'bg-gray-400', labelKey: 'waiting' },
  completed: { color: 'bg-green-500', labelKey: 'respDone' },
  stopped: { color: 'bg-red-500', labelKey: 'respStopped' },
  error: { color: 'bg-red-500', labelKey: 'respStopped' },
}

const CellStatusBadge: FC<Props> = ({ status, requestedAt, completedAt }) => {
  const { t } = useTranslation()
  const cfg = STATUS_MAP[status]
  const req = fmt(requestedAt)
  const done = fmt(completedAt)
  const elapsed = requestedAt && completedAt ? ((completedAt - requestedAt) / 1000).toFixed(1) : null
  return (
    <div className="flex flex-col px-2 py-0.5">
      <div className="flex items-center gap-1">
        <span className={cx('w-2 h-2 rounded-full', cfg.color)} />
        <span className="text-xs text-light-text">{t(cfg.labelKey)}</span>
      </div>
      {(req || done) && (
        <div className="text-[10px] text-light-text leading-tight mt-0.5">
          {req && <span>⏱ 요청 {req}</span>}
          {done && (
            <span className="ml-1">
              · 완료 {done}
              {elapsed ? ` (${elapsed}s)` : ''}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export default CellStatusBadge
export type { CellStatus }
