import { useTranslation } from 'react-i18next'
import { RoundEngine } from '~app/hooks/use-round-engine'
import Button from './Button'

interface Props {
  engine: RoundEngine
  onOpenSave: () => void
}

function RoundActionButton({ engine, onOpenSave }: Props) {
  const { t } = useTranslation()
  const st = engine.session?.status ?? 'IDLE'
  switch (st) {
    case 'WAITING':
      return <Button type="button" color="flat" text={t('stop')} onClick={engine.stop} />
    case 'STOPPED':
      return (
        <>
          <Button type="button" text={t('resume')} onClick={engine.resume} />
          <Button type="button" color="flat" text={t('end')} onClick={engine.endSession} />
        </>
      )
    case 'DONE':
      return (
        <>
          <Button type="button" color="primary" text={t('save')} onClick={onOpenSave} />
          <Button type="button" color="flat" text={t('newChat')} onClick={engine.reset} />
        </>
      )
    case 'ROUND_COMPLETE':
      return (
        <>
          <Button type="submit" color="primary" text={t('nextRound')} />
          <Button type="button" text={t('endSave')} onClick={engine.endSession} />
        </>
      )
    default:
      return <Button type="submit" color="primary" text={t('send')} />
  }
}

export default RoundActionButton
