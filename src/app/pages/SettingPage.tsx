import { motion } from 'framer-motion'
import { FC, useCallback, useEffect, useState } from 'react'
import toast, { Toaster } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import Button from '~app/components/Button'
import ExportDataPanel from '~app/components/Settings/ExportDataPanel'
import ShortcutPanel from '~app/components/Settings/ShortcutPanel'
import { getUserConfig, updateUserConfig, UserConfig } from '~services/user-config'
import { getVersion } from '~utils'
import PagePanel from '../components/Page'

function SettingPage() {
  const { t } = useTranslation()
  const [userConfig, setUserConfig] = useState<UserConfig | undefined>(undefined)

  useEffect(() => {
    getUserConfig().then((config) => setUserConfig(config))
  }, [])

  const save = useCallback(async () => {
    if (!userConfig) return
    await updateUserConfig(userConfig)
    toast.success('Saved')
    setTimeout(() => location.reload(), 500)
  }, [userConfig])

  if (!userConfig) {
    return null
  }

  return (
    <PagePanel title={`${t('Settings')} (v${getVersion()})`}>
      <div className="flex flex-col gap-5 mt-3 mb-10 px-10">
        <ShortcutPanel />
        <ExportDataPanel />
      </div>
      <motion.div
        className="sticky bottom-0 w-full bg-primary-background border-t-2 border-primary-border px-5 py-4 drop-shadow flex flex-row items-center justify-center"
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        transition={{ type: 'tween', ease: 'easeInOut' }}
      >
        <Button color="primary" size="small" text={t('Save changes')} onClick={save} className="py-2" />
      </motion.div>
      <Toaster position="bottom-center" />
    </PagePanel>
  )
}

export default SettingPage
