import Browser from 'webextension-polyfill'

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

    const csPort = await connectToCSWithRetry(tabId, `dom-cs:${llm}`)
    if (!csPort) {
      appPort.postMessage({
        action: 'ERROR',
        code: 'ERR_002',
        message: 'Content script not available — login required',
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
