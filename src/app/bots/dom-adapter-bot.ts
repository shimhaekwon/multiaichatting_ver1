import { AbstractBot, SendMessageParams } from './abstract-bot'
import { ChatError, ErrorCode } from '~utils/errors'
import { BotId } from './index'

const ERROR_MAP: Record<string, ErrorCode> = {
  ERR_001: ErrorCode.LLM_TAB_NOT_FOUND,
  ERR_002: ErrorCode.MISSING_HOST_PERMISSION,
  ERR_003: ErrorCode.NETWORK_ERROR,
  ERR_004: ErrorCode.DOM_SELECTOR_FAILED,
  ERR_005: ErrorCode.TOKEN_LIMIT_EXCEEDED,
  ERR_006: ErrorCode.RESPONSE_TIMEOUT,
}

export abstract class DomAdapterBot extends AbstractBot {
  abstract llm: BotId

  async doSendMessage(params: SendMessageParams) {
    const port = chrome.runtime.connect(undefined, { name: `dom:${this.llm}` })
    const cleanup = () => {
      try {
        port.disconnect()
      } catch {
        /* already disconnected */
      }
    }
    params.signal?.addEventListener('abort', () => {
      try {
        port.postMessage({ action: 'STOP' })
      } catch {
        params.onEvent({ type: 'DONE' })
        cleanup()
      }
    })
    port.onMessage.addListener((msg: any) => {
      if (msg.action === 'RESPONSE_CHUNK') {
        params.onEvent({ type: 'UPDATE_ANSWER', data: { text: msg.content } })
      } else if (msg.action === 'DONE') {
        params.onEvent({ type: 'DONE' })
        cleanup()
      } else if (msg.action === 'ERROR') {
        params.onEvent({
          type: 'ERROR',
          error: new ChatError(msg.message ?? msg.code, ERROR_MAP[msg.code] ?? ErrorCode.UNKOWN_ERROR),
        })
        cleanup()
      }
    })
    port.postMessage({ action: 'SEND_PROMPT', llm: this.llm, prompt: params.prompt })
  }

  resetConversation() {}
}
