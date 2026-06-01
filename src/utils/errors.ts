export enum ErrorCode {
  CONVERSATION_LIMIT = 'CONVERSATION_LIMIT',
  UNKOWN_ERROR = 'UNKOWN_ERROR',
  MISSING_HOST_PERMISSION = 'MISSING_HOST_PERMISSION',
  NETWORK_ERROR = 'NETWORK_ERROR',
  LLM_TAB_NOT_FOUND = 'LLM_TAB_NOT_FOUND',
  DOM_SELECTOR_FAILED = 'DOM_SELECTOR_FAILED',
  TOKEN_LIMIT_EXCEEDED = 'TOKEN_LIMIT_EXCEEDED',
  RESPONSE_TIMEOUT = 'RESPONSE_TIMEOUT',
}

export class ChatError extends Error {
  code: ErrorCode
  constructor(message: string, code: ErrorCode) {
    super(message)
    this.code = code
  }
}
