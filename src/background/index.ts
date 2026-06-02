import Browser from 'webextension-polyfill'
import { mcNetInterceptor } from '~/content-script/net-intercept'

// expose storage.session to content scripts
chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' })

const LLM_URL: Record<string, string> = {
  chatgpt: 'https://chatgpt.com',
  claude: 'https://claude.ai',
  perplexity: 'https://www.perplexity.ai',
  gemini: 'https://gemini.google.com',
  deepseek: 'https://chat.deepseek.com',
  grok: 'https://grok.com',
}

async function ensureTab(llm: string): Promise<number | null> {
  const url = LLM_URL[llm]
  if (!url) return null
  const found = await chrome.tabs.query({ url: url + '/*' })
  if (found[0]?.id != null) return found[0].id
  const tab = await chrome.tabs.create({ url, active: false })
  return await new Promise<number | null>((resolve) => {
    const to = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(li)
      resolve(tab.id ?? null)
    }, 15000)
    const li = (id: number, info: { status?: string }) => {
      if (id === tab.id && info.status === 'complete') {
        clearTimeout(to)
        chrome.tabs.onUpdated.removeListener(li)
        resolve(tab.id ?? null)
      }
    }
    chrome.tabs.onUpdated.addListener(li)
  })
}

// [Task #7 Phase 1] 네트워크 인터셉터(MAIN world)를 프롬프트 전송 직전에 주입.
// 완성 스트림 fetch 는 전송 시점에 발생하므로, 여기서 주입하면 그 fetch 를 항상 선행 패치한다.
// MAIN world 라야 페이지의 fetch/XHR 를 잡을 수 있고(ISOLATED CS 의 fetch 는 별개), Chrome 주입이라 CSP 면제.
// 인터셉터는 window.__mcNetInstalled 가드로 idempotent → 매 전송 호출해도 이중 패치 없음.
// 실패(제약 페이지/미준비)는 non-fatal — 기존 DOM 어댑터 경로는 그대로 동작한다.
async function installNetInterceptor(tabId: number): Promise<void> {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      injectImmediately: true,
      func: mcNetInterceptor,
    })
  } catch {
    /* 제약 페이지 / 탭 미준비 / 권한 — 무시(진단 전용, 실패해도 라운드 동작 무관) */
  }
}

// content script 가 없는 탭(확장 리로드 후 기존 탭, 설치 전부터 열려 있던 탭)에 프로그램적으로 주입.
// dom-adapter 는 window 플래그로 중복 초기화를 막으므로 이미 있던 탭에 또 넣어도 안전하다(무동작).
async function injectContentScript(tabId: number): Promise<void> {
  try {
    const js = chrome.runtime.getManifest().content_scripts?.[0]?.js
    if (js && js.length) {
      await chrome.scripting.executeScript({ target: { tabId }, files: js })
    }
  } catch {
    /* 이미 주입됨 / 권한 없음 / 제약 페이지 등 — 무시 */
  }
}

async function connectToCSWithRetry(
  tabId: number,
  name: string,
  retries = 3,
  delay = 300,
): Promise<chrome.runtime.Port | null> {
  for (let i = 0; i < retries; i++) {
    try {
      const port = chrome.tabs.connect(tabId, { name })
      const result = await new Promise<chrome.runtime.Port | null>((resolve) => {
        port.onDisconnect.addListener(() => resolve(null))
        setTimeout(() => resolve(port), 100)
      })
      if (result !== null) return result
    } catch {
      /* tabs.connect failed */
    }
    // [ERR_002 자동복구] 연결 실패 = content script 미주입 → 주입 후 재시도(확장 리로드 후 F5 불필요하게)
    await injectContentScript(tabId)
    if (i < retries - 1) await new Promise((r) => setTimeout(r, delay))
  }
  return null
}

// Port relay: app (DomAdapterBot) ↔ content script (dom-adapter.ts)
chrome.runtime.onConnect.addListener((appPort) => {
  if (!appPort.name.startsWith('dom:')) return
  const llm = appPort.name.split(':')[1]

  appPort.onMessage.addListener(async (msg: any) => {
    if (msg.action !== 'SEND_PROMPT') return

    const tabId = await ensureTab(llm)
    if (!tabId) {
      appPort.postMessage({ action: 'ERROR', code: 'ERR_001', message: 'Could not open LLM tab' })
      return
    }

    // [Task #7 Phase 1] 프롬프트 전송 → 완성 fetch 발생 전에 MAIN world 인터셉터 선주입(진단 전용).
    await installNetInterceptor(tabId)

    const csPort = await connectToCSWithRetry(tabId, `dom-cs:${llm}`)
    if (!csPort) {
      appPort.postMessage({
        action: 'ERROR',
        code: 'ERR_002',
        message: 'LLM 탭에 연결하지 못했습니다 — 해당 탭을 새로고침(F5)한 뒤 다시 시도하거나 로그인 상태를 확인하세요.',
      })
      return
    }

    // Forward CS → app
    csPort.onMessage.addListener((m: any) => {
      try {
        appPort.postMessage(m)
      } catch {
        csPort.disconnect()
      }
    })

    // Forward app (STOP) → CS
    const stopListener = (m: any) => {
      if (m.action === 'STOP') {
        try {
          csPort.postMessage(m)
        } catch {
          /* CS gone */
        }
      }
    }
    appPort.onMessage.addListener(stopListener)

    // Cleanup
    const cleanup = () => {
      appPort.onMessage.removeListener(stopListener)
      try {
        csPort.disconnect()
      } catch {
        /* already gone */
      }
      try {
        appPort.postMessage({ action: 'ERROR', code: 'ERR_002', message: 'LLM tab connection lost' })
      } catch {
        /* appPort may be gone */
      }
    }
    csPort.onDisconnect.addListener(cleanup)

    // Send the initial prompt
    try {
      csPort.postMessage(msg)
    } catch {
      cleanup()
    }
  })
})

async function openAppPage() {
  const tabs = await Browser.tabs.query({})
  const url = Browser.runtime.getURL('app.html')
  const tab = tabs.find((tab) => tab.url?.startsWith(url))
  if (tab) {
    await Browser.tabs.update(tab.id, { active: true })
    return
  }
  await Browser.tabs.create({ url: 'app.html' })
}

Browser.action.onClicked.addListener(() => {
  openAppPage()
})

Browser.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    Browser.tabs.create({ url: 'app.html#/setting' })
  }
})

Browser.commands.onCommand.addListener(async (command) => {
  console.debug(`Command: ${command}`)
  if (command === 'open-app') {
    openAppPage()
  }
})
