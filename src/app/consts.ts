import chatgptLogo from '~/assets/logos/chatgpt.svg'
import claudeLogo from '~/assets/logos/anthropic.png'
import geminiLogo from '~/assets/logos/gemini.png'
import pplxLogo from '~/assets/logos/pplx.jpg'
import grokLogo from '~/assets/logos/grok.png'
import { BotId } from './bots'

const DEEPSEEK_FALLBACK =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="4" fill="#4F46E5"/><text x="16" y="22" text-anchor="middle" fill="white" font-size="14" font-weight="bold" font-family="sans-serif">DS</text></svg>',
  )

export const CHATBOTS: Record<BotId, { name: string; avatar: string }> = {
  chatgpt: { name: 'ChatGPT', avatar: chatgptLogo },
  claude: { name: 'Claude', avatar: claudeLogo },
  gemini: { name: 'Gemini', avatar: geminiLogo },
  deepseek: { name: 'DeepSeek', avatar: DEEPSEEK_FALLBACK },
  perplexity: { name: 'Perplexity', avatar: pplxLogo },
  grok: { name: 'Grok', avatar: grokLogo },
}

export const TOKEN_LIMIT_OPTIONS = [100, 500, 1000, 3000, 5000, 10000] as const
export const MAX_ROUNDS_OPTIONS = [3, 5, 7, 9] as const
export const MAX_CONCURRENT_LLMS = 6

export type Layout = 'sixGrid'
