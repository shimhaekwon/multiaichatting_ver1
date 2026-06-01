import { ChatGPTDomBot } from './chatgpt'
import { ClaudeDomBot } from './claude'
import { GeminiDomBot } from './gemini'
import { DeepSeekDomBot } from './deepseek'
import { PerplexityDomBot } from './perplexity'
import { GrokDomBot } from './grok'

export type BotId = 'chatgpt' | 'claude' | 'gemini' | 'deepseek' | 'perplexity' | 'grok'

export function createBotInstance(botId: BotId) {
  switch (botId) {
    case 'chatgpt':
      return new ChatGPTDomBot()
    case 'claude':
      return new ClaudeDomBot()
    case 'gemini':
      return new GeminiDomBot()
    case 'deepseek':
      return new DeepSeekDomBot()
    case 'perplexity':
      return new PerplexityDomBot()
    case 'grok':
      return new GrokDomBot()
  }
}

export type BotInstance = ReturnType<typeof createBotInstance>
