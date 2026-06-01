import { Link } from '@tanstack/react-router'
import { motion } from 'framer-motion'
import { useAtom, useAtomValue } from 'jotai'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import allInOneIcon from '~/assets/all-in-one.svg'
import collapseIcon from '~/assets/icons/collapse.svg'
import feedbackIcon from '~/assets/icons/feedback.svg'
import githubIcon from '~/assets/icons/github.svg'
import settingIcon from '~/assets/icons/setting.svg'
import themeIcon from '~/assets/icons/theme.svg'
import minimalLogo from '~/assets/minimal-logo.svg'
import logo from '~/assets/santa-logo.png'
import { cx } from '~/utils'
import { CHATBOTS } from '~app/consts'
import { sidebarCollapsedAtom } from '~app/state'
import { roundSessionAtom, selectedLLMsAtom } from '~app/state/round'
import { BotId } from '~app/bots'
import ThemeSettingModal from '../ThemeSettingModal'
import Tooltip from '../Tooltip'
import NavLink from './NavLink'

function IconButton(props: { icon: string; onClick?: () => void }) {
  return (
    <div
      className="p-[6px] rounded-[10px] w-fit cursor-pointer hover:opacity-80 bg-secondary bg-opacity-20"
      onClick={props.onClick}
    >
      <img src={props.icon} className="w-6 h-6" />
    </div>
  )
}

function Sidebar() {
  const { t } = useTranslation()
  const [collapsed, setCollapsed] = useAtom(sidebarCollapsedAtom)
  const [themeSettingModalOpen, setThemeSettingModalOpen] = useState(false)
  const [selectedLLMs, setSelectedLLMs] = useAtom(selectedLLMsAtom)
  const session = useAtomValue(roundSessionAtom)
  const llmLocked = session !== null && session.status !== 'IDLE'

  const toggleLlm = (botId: BotId) => {
    if (llmLocked) return
    setSelectedLLMs((prev) => {
      if (prev.includes(botId)) {
        if (prev.length <= 1) {
          toast(t('llmMinOne'))
          return prev
        }
        return prev.filter((b) => b !== botId)
      }
      if (prev.length >= 6) {
        toast(t('llmMaxSix'))
        return prev
      }
      return [...prev, botId]
    })
  }

  const allBotIds = Object.keys(CHATBOTS) as BotId[]
  const toggleAll = () => {
    if (llmLocked) return
    // 전체선택 ↔ 첫 1개(최소 1 유지)
    setSelectedLLMs((prev) => (prev.length === allBotIds.length ? prev.slice(0, 1) : [...allBotIds]))
  }

  return (
    <motion.aside
      className={cx(
        'flex flex-col bg-primary-background bg-opacity-40 overflow-hidden',
        collapsed ? 'items-center px-[15px]' : 'w-[230px] px-4',
      )}
    >
      <div className={cx('flex mt-8 gap-3 items-center', collapsed ? 'flex-col-reverse' : 'flex-row justify-between')}>
        {collapsed ? <img src={minimalLogo} className="w-[30px]" /> : <img src={logo} className="w-[100px] ml-2" />}
        <motion.img
          src={collapseIcon}
          className={cx('w-6 h-6 cursor-pointer')}
          animate={{ rotate: collapsed ? 180 : 0 }}
          onClick={() => setCollapsed((c) => !c)}
        />
      </div>
      <div className="flex flex-col gap-[13px] mt-10 overflow-y-auto scrollbar-none">
        <NavLink to="/" text={'All-In-One'} icon={allInOneIcon} iconOnly={collapsed} />
      </div>
      {!collapsed && (
        <div className="mt-4 px-2">
          <div className="text-xs text-light-text font-medium mb-2">{t('llmSelect')}</div>
          <div className="flex flex-col gap-1">
            <label className={cx('flex items-center gap-2 text-sm cursor-pointer font-medium', llmLocked && 'opacity-50')}>
              <input
                type="checkbox"
                className="rounded"
                checked={selectedLLMs.length === allBotIds.length}
                disabled={llmLocked}
                onChange={toggleAll}
              />
              <span>{t('selectAll')}</span>
            </label>
            {(Object.keys(CHATBOTS) as BotId[]).map((botId) => (
              <label
                key={botId}
                className={cx('flex items-center gap-2 text-sm cursor-pointer', llmLocked && 'opacity-50')}
              >
                <input
                  type="checkbox"
                  className="rounded"
                  checked={selectedLLMs.includes(botId)}
                  disabled={llmLocked}
                  onChange={() => toggleLlm(botId)}
                />
                <img src={CHATBOTS[botId].avatar} className="w-4 h-4 object-contain rounded-sm" />
                <span>{CHATBOTS[botId].name}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="mt-auto pt-2">
        {!collapsed && <hr className="border-[#ffffff4d]" />}
        <div className={cx('flex mt-5 gap-[10px] mb-4', collapsed ? 'flex-col' : 'flex-row ')}>
          {!collapsed && (
            <Tooltip content={t('GitHub')}>
              <a href="https://github.com/chathub-dev/chathub?utm_source=extension" target="_blank" rel="noreferrer">
                <IconButton icon={githubIcon} />
              </a>
            </Tooltip>
          )}
          {!collapsed && (
            <Tooltip content={t('Feedback')}>
              <a href="https://github.com/chathub-dev/chathub/issues" target="_blank" rel="noreferrer">
                <IconButton icon={feedbackIcon} />
              </a>
            </Tooltip>
          )}
          {!collapsed && (
            <Tooltip content={t('Display')}>
              <a onClick={() => setThemeSettingModalOpen(true)}>
                <IconButton icon={themeIcon} />
              </a>
            </Tooltip>
          )}
          <Tooltip content={t('Settings')}>
            <Link to="/setting">
              <IconButton icon={settingIcon} />
            </Link>
          </Tooltip>
        </div>
      </div>
      <ThemeSettingModal open={themeSettingModalOpen} onClose={() => setThemeSettingModalOpen(false)} />
    </motion.aside>
  )
}

export default Sidebar
