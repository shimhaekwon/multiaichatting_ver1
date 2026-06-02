import cfg from './adapter-config.json'

// 진단용 디버그 로그 (각 LLM 탭 콘솔에 [MC] 태그로 출력). 필요 시 true 로.
const DEBUG = false
const log = (...a: any[]) => {
  if (DEBUG) console.log('[MC]', ...a)
}

interface AdapterSelectors {
  version: number
  promptArea: string
  promptIsContentEditable?: boolean
  // 입력 주입 방식. 일부 리치텍스트 에디터는 textContent/native-setter로 내부 모델이 갱신되지 않음:
  //  - 'execCommand': TipTap/ProseMirror (Grok). selectAll+insertText로 editing 파이프라인(beforeinput) 경유
  //  - 'paste'      : Lexical (Perplexity). 합성 paste 이벤트의 clipboardData를 에디터가 직접 읽어 모델 갱신
  //  - 미지정       : ChatGPT/Claude/Gemini(contenteditable) · DeepSeek(textarea) 기존 경로
  fillMethod?: 'execCommand' | 'paste'
  sendButton?: string
  responseArea: string
  stopButton?: string
  generatingFlag?: string
  doneDebounceMs?: number
  loginIndicator?: string
}

const configs = cfg as unknown as Record<string, AdapterSelectors>

const $ = (sel?: string) => (sel ? document.querySelector<HTMLElement>(sel) : null)
const $all = (sel?: string) => (sel ? [...document.querySelectorAll<HTMLElement>(sel)] : [])

function isLoginPage(s: AdapterSelectors): boolean {
  if (s.loginIndicator) return !!$(s.loginIndicator)
  return !$(s.promptArea)
}

function placeCaretAtEnd(el: HTMLElement) {
  try {
    const r = document.createRange()
    r.selectNodeContents(el)
    r.collapse(false)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(r)
  } catch {
    /* selection API unavailable */
  }
}

function fillPrompt(s: AdapterSelectors, prompt: string) {
  const box = $(s.promptArea)
  if (!box) return
  box.focus()
  // [Grok] TipTap/ProseMirror: textContent 직접 설정은 에디터 내부 모델을 갱신하지 않아 제출이 빈 값으로 나감.
  // selectAll 후 execCommand insertText 는 beforeinput 을 발생시켜 에디터가 모델을 동기화함. (실측: paste/textContent ✗)
  if (s.fillMethod === 'execCommand') {
    document.execCommand('selectAll', false)
    document.execCommand('insertText', false, prompt)
    return
  }
  // [Perplexity] Lexical: textContent/execCommand 모두 모델 미갱신. 합성 paste 의 clipboardData 를 에디터가 직접 읽어 채움. (실측)
  if (s.fillMethod === 'paste') {
    placeCaretAtEnd(box)
    const dt = new DataTransfer()
    dt.setData('text/plain', prompt)
    box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }))
    return
  }
  if (s.promptIsContentEditable) {
    box.textContent = prompt
    box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: prompt }))
    if (box.textContent !== prompt) {
      document.execCommand('insertText', false, prompt)
    }
  } else {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')!.set!
    setter.call(box, prompt)
    box.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

function pressEnterOrClick(s: AdapterSelectors) {
  const btn = s.sendButton ? $(s.sendButton) : null
  if (btn) {
    btn.click()
  } else {
    $(s.promptArea)?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }),
    )
  }
}

function findStop(s: AdapterSelectors): HTMLElement | null {
  if (!s.stopButton) return null
  if (s.stopButton.includes('*|href')) {
    return document.querySelector<HTMLElement>("use[*|href$='pplx-icon-player-stop-filled']")?.closest('button') ?? null
  }
  return $(s.stopButton)
}

// baseCount = **전송 직전** responseArea 요소 수(= 직전 라운드까지의 응답 수). 새 응답은 그보다 개수가 늘어난다.
// [staleness fix] 새 라운드 시작 시 DOM 엔 직전 라운드 응답이 responseArea 의 마지막 요소로 남아 있어, baseline
// 없이 els[last] 를 읽으면 새 응답 컨테이너가 뜨기 전에 stop버튼 부재(`!stop`)/텍스트 안정(`stable`)으로 직전
// 응답에 done 이 걸린다 → 라운드 N 셀에 R(N-1) 저장 = "한 라운드씩 밀림". baseCount 게이팅으로 차단.
// (6종 모두 responseArea = 턴별 누적 컨테이너라 새 라운드면 개수가 +1. 개수 기준이라 SPA 리렌더의 노드 교체엔 영향 없음.)
function observeResponse(
  s: AdapterSelectors,
  baseCount: number,
  onUpdate: (text: string, done: boolean) => void,
  onError: (code: string, message: string) => void,
): () => void {
  let lastText = ''
  let lastChange = Date.now()
  const startedAt = Date.now()
  const debounce = s.doneDebounceMs ?? 1500
  let finished = false
  let mo: MutationObserver | null = null
  let timer: ReturnType<typeof setInterval> | null = null
  let lastCheck = 0
  let hintShown = false
  // [안전망] 백그라운드 탭은 rAF 렌더가 멈춰(ChatGPT/Gemini 등) 응답이 DOM 에 안 그려질 수 있다.
  // 그러면 done 이 영영 안 와 라운드가 hang 하므로, 아래 상한으로 종료시키고 사용자에게 포그라운드 힌트를 표시한다.
  const HIDDEN_HINT_MS = 7000 // 숨김+무텍스트 7초 → "탭을 앞으로" 힌트 표시
  const HIDDEN_MAX_MS = 60000 // 숨김+무텍스트 60초 → 타임아웃(라운드 종료)
  const HARD_MAX_MS = 180000 // 모든 경우 절대 상한

  const cleanup = () => {
    finished = true
    mo?.disconnect()
    if (timer) clearInterval(timer)
  }

  const check = () => {
    if (finished) return
    const els = $all(s.responseArea)
    // 새 응답(요소 개수가 baseCount 초과)이 확인되기 전엔 cur='' → lastText 미충전 → stale done 불가.
    const cur = els.length > baseCount ? els[els.length - 1].innerText || '' : ''
    if (cur !== lastText) {
      lastText = cur
      lastChange = Date.now()
      onUpdate(cur, false)
    }
    const flag = s.generatingFlag ? $(s.generatingFlag) : null
    const stop = findStop(s)
    const stable = Date.now() - lastChange > debounce
    let done = false
    if (s.generatingFlag) {
      done = !flag && !!lastText
    } else if (s.stopButton) {
      // [RT-1] stop 버튼 소멸 OR 텍스트 안정화 — selector 노후 시에도 종료되도록 안전망
      done = !!lastText && (!stop || stable)
    } else {
      done = !!lastText && stable
    }
    log('observe', { resp: els.length, base: baseCount, len: lastText.length, stop: !!stop, stable, done })
    if (done) {
      cleanup()
      onUpdate(lastText, true)
      return
    }
    // [안전망] 영구 hang 방지 + 백그라운드 안내. (숨김 탭 setInterval 은 ~1초로 throttle 되지만 상한 판정엔 충분)
    const waited = Date.now() - startedAt
    if (!lastText && document.hidden) {
      if (!hintShown && waited > HIDDEN_HINT_MS) {
        hintShown = true
        onUpdate('⏸ 이 LLM 탭이 백그라운드라 응답이 화면에 그려지지 않습니다. 탭을 앞으로 가져오면 표시됩니다…', false)
      }
      if (waited > HIDDEN_MAX_MS) {
        cleanup()
        onError('ERR_006', '백그라운드 탭에서 응답이 렌더되지 않아 받지 못했습니다. 해당 LLM 탭을 앞으로 가져온 뒤 다시 시도하세요.')
        return
      }
    }
    if (waited > HARD_MAX_MS) {
      cleanup()
      onError('ERR_006', '응답 시간이 초과되었습니다.')
    }
  }

  // [백그라운드 탭 대응] MutationObserver는 비활성 탭에서도 DOM 변화를 감지(setInterval throttle 회피).
  // 비활성 탭에서 ChatGPT 응답이 탭을 열어야만 넘어오던 문제 해결. 스트리밍 mutation 폭주는 100ms throttle.
  mo = new MutationObserver(() => {
    const now = Date.now()
    if (now - lastCheck >= 100) {
      lastCheck = now
      check()
    }
  })
  mo.observe(document.body, { childList: true, subtree: true, characterData: true })
  // 안정화(debounce) 판정용 보조 타이머(백그라운드선 throttle되지만 DOM 변화는 MutationObserver가 잡음)
  timer = setInterval(check, 500)
  check()
  return cleanup
}

// 자동 재주입(ERR_002 복구)으로 content script 인스턴스가 둘이 돼도 onConnect 이중 등록을 막는다(window 플래그).
const mcWin = window as unknown as { __mcAdapterReady?: boolean }
if (!mcWin.__mcAdapterReady) {
  mcWin.__mcAdapterReady = true
  chrome.runtime.onConnect.addListener(handleAppConnect)
}

function handleAppConnect(port: chrome.runtime.Port) {
  let currentSelectors: AdapterSelectors | undefined
  let stopObserve: (() => void) | null = null

  port.onMessage.addListener(async (msg: any) => {
    if (msg.action === 'SEND_PROMPT') {
      const s = configs[msg.llm]
      log('SEND_PROMPT', msg.llm, location.href)
      if (!s?.promptArea || !s?.responseArea) {
        port.postMessage({ action: 'ERROR', code: 'ERR_004', message: 'Selector not found for LLM: ' + msg.llm })
        return
      }
      currentSelectors = s
      // [ERR_002] promptArea 렌더 대기: 새로 연 탭은 status=complete여도 SPA 렌더 전일 수 있음 (최대 ~3초)
      for (let i = 0; i < 30 && !document.querySelector(s.promptArea); i++) {
        await new Promise((r) => setTimeout(r, 100))
      }
      log('promptArea?', !!document.querySelector(s.promptArea), 'isLoginPage?', isLoginPage(s))
      if (isLoginPage(s)) {
        port.postMessage({ action: 'ERROR', code: 'ERR_002', message: 'Login required or site not ready' })
        return
      }
      // [staleness fix] 전송 전 기존 응답 수를 baseline 으로 고정 — 새 응답은 이보다 개수가 늘어난다.
      // (직전 라운드 응답이나, 이 LLM 탭에 이미 있던 대화 이력을 새 응답으로 오인하지 않게.)
      const baseCount = document.querySelectorAll(s.responseArea).length
      fillPrompt(s, msg.prompt)
      await new Promise((r) => setTimeout(r, 300))
      pressEnterOrClick(s)
      stopObserve = observeResponse(
        s,
        baseCount,
        (text, done) => {
          port.postMessage(done ? { action: 'DONE' } : { action: 'RESPONSE_CHUNK', content: text })
        },
        (code, message) => {
          port.postMessage({ action: 'ERROR', code, message })
        },
      )
      port.onDisconnect.addListener(() => {
        stopObserve?.()
        stopObserve = null
      })
    } else if (msg.action === 'STOP') {
      if (currentSelectors) findStop(currentSelectors)?.click()
      stopObserve?.()
      stopObserve = null
      port.postMessage({ action: 'DONE' })
    }
  })
}
