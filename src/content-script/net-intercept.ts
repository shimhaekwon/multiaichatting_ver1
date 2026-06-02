/**
 * net-intercept (Task #7 — Phase 1: 진단/학습 전용)
 *
 * 목적: 백그라운드 탭 throttle 근본해결의 1단계. 각 LLM 사이트의 **완성 스트림(SSE/청크) 응답을
 *       네트워크 레벨에서 가로채** 포맷을 실측 학습한다. (DOM 렌더·탭 가시성과 무관하게 토큰을 잡을 수
 *       있는지, 사이트별 엔드포인트/포맷이 무엇인지 파악)
 *
 * 주입: background 가 `chrome.scripting.executeScript({ world:'MAIN', func: mcNetInterceptor })` 로
 *       **페이지(MAIN) 컨텍스트**에 주입한다. (콘텐츠 스크립트 ISOLATED world 의 fetch 를 패치해도
 *       페이지의 fetch 는 별개라 못 잡음 → 반드시 MAIN world. crxjs 로더는 MAIN world 에서 chrome.runtime
 *       부재로 못 쓰므로 executeScript 경로 사용. Chrome 주입이라 페이지 CSP 도 면제.)
 *
 * 안전 불변식 (Phase 1 은 "추가만" — 기존 DOM 어댑터 경로 무손상):
 *   1) 페이지가 받는 응답을 절대 변형하지 않는다 — 원본 Promise/Response 를 그대로 반환하고, **clone() 만**
 *      별도로 읽는다. fetch 원본은 항상 먼저 호출하고, 캡처는 try/catch 안의 best-effort.
 *   2) window.__mcNetInstalled 가드로 중복 주입(이중 패치)을 막는다.
 *   3) 캡처 결과는 `window.__mcNet` 링버퍼에만 쌓는다(메모리 상한). done 판정 등 라운드 로직엔 아직 미사용.
 *
 * ⚠️ 이 함수는 executeScript 로 직렬화(func.toString())되어 MAIN world 에서 실행된다. 따라서
 *    **외부 식별자(import/모듈 전역/헬퍼)를 절대 참조하면 안 된다 — 100% 자기완결**이어야 한다.
 *    (표준 web 전역 window/fetch/XMLHttpRequest/TextDecoder/JSON/location/console 만 사용)
 *
 * 사용자 검증: 확장 리로드 후 app.html 에서 1라운드 전송 → 각 LLM 탭 콘솔에서
 *    `window.__mcNet.dump()` 입력 → 캡처된 url/ctype/포맷 head 확인 후 보고. (Phase 2 파서 입력)
 */
export function mcNetInterceptor(): void {
  try {
    const w = window as unknown as Record<string, any>
    if (w.__mcNetInstalled) return
    w.__mcNetInstalled = true

    const MAX_ENTRIES = 40
    const MAX_CAPTURE_BYTES = 200000
    const store: any[] = []

    const host = location.host
    const llm =
      host.indexOf('chatgpt') >= 0 || host.indexOf('openai') >= 0
        ? 'chatgpt'
        : host.indexOf('claude') >= 0
        ? 'claude'
        : host.indexOf('perplexity') >= 0
        ? 'perplexity'
        : host.indexOf('gemini') >= 0 || host.indexOf('google') >= 0
        ? 'gemini'
        : host.indexOf('deepseek') >= 0
        ? 'deepseek'
        : host.indexOf('grok') >= 0
        ? 'grok'
        : host

    // 완성(completion) 엔드포인트 휴리스틱. Phase 1 은 학습이 목적이라 다소 넓게 잡고, 응답이
    // event-stream 이면 url 무관하게도 캡처(아래 fetch 분기). 노이즈는 링버퍼 상한으로 흡수.
    const looksLikeCompletion = (raw: string): boolean => {
      try {
        const u = raw.toLowerCase()
        if (u.indexOf('/backend-api/conversation') >= 0) return true // chatgpt
        if (u.indexOf('/backend-anon/conversation') >= 0) return true // chatgpt(anon)
        if (u.indexOf('chat_conversations') >= 0 && u.indexOf('completion') >= 0) return true // claude
        if (u.indexOf('/api/organizations/') >= 0 && u.indexOf('completion') >= 0) return true // claude
        if (u.indexOf('/api/v0/chat/completion') >= 0) return true // deepseek
        if (u.indexOf('streamgenerate') >= 0) return true // gemini
        if (u.indexOf('/rest/') >= 0 && (u.indexOf('sse') >= 0 || u.indexOf('perplexity_ask') >= 0)) return true // perplexity
        if (u.indexOf('/responses') >= 0) return true // grok
        if (u.indexOf('completion') >= 0) return true // generic 후보
        return false
      } catch {
        return false
      }
    }

    const head = (s: string, n: number): string =>
      s.length > n ? s.slice(0, n) + '…[+' + (s.length - n) + 'B]' : s

    const record = (entry: any): void => {
      try {
        entry.ts = new Date().toISOString()
        entry.llm = llm
        store.push(entry)
        if (store.length > MAX_ENTRIES) store.shift()
        // Phase 2 용 신호(현재 ISOLATED 측 미구독). 요청당 1회만 — 저volume.
        window.postMessage({ source: 'mc-net', kind: 'capture', entry }, '*')
      } catch {
        /* noop */
      }
    }

    const reqBodyHead = (init: any): string | undefined => {
      try {
        const b = init && init.body
        return typeof b === 'string' ? head(b, 400) : b ? '[' + (b.constructor && b.constructor.name) + ']' : undefined
      } catch {
        return undefined
      }
    }

    // ---------- fetch 패치 ----------
    const origFetch = w.fetch
    if (typeof origFetch === 'function') {
      w.fetch = function (this: any, ...args: any[]): any {
        let url = ''
        try {
          const req = args[0]
          url = typeof req === 'string' ? req : (req && req.url) || String(req)
        } catch {
          /* ignore */
        }
        const p = origFetch.apply(this, args) // 페이지는 항상 원본 결과를 받는다
        try {
          if (url && looksLikeCompletion(url) && p && typeof p.then === 'function') {
            const reqHead = reqBodyHead(args[1])
            p.then((resp: Response) => {
              try {
                const ctype = (resp.headers && resp.headers.get('content-type')) || ''
                const clone = resp.clone() // 원본 body 는 페이지가 소비, 우리는 clone 만 읽음
                if (!clone.body) {
                  clone
                    .text()
                    .then((t) =>
                      record({ url, status: resp.status, ctype, kind: 'fetch-text', reqHead, length: t.length, sampleHead: head(t, 600) }),
                    )
                    .catch(() => undefined)
                  return
                }
                const isStream = ctype.indexOf('event-stream') >= 0 || ctype.indexOf('stream') >= 0
                const reader = clone.body.getReader()
                const dec = new TextDecoder()
                let buf = ''
                let chunks = 0
                const pump = (): any =>
                  reader.read().then((r: any) => {
                    if (r.done) {
                      record({
                        url,
                        status: resp.status,
                        ctype,
                        kind: isStream ? 'fetch-sse' : 'fetch-body',
                        reqHead,
                        chunks,
                        length: buf.length,
                        sampleHead: head(buf, 800),
                        sampleTail: buf.length > 800 ? head(buf.slice(-400), 400) : undefined,
                      })
                      return
                    }
                    chunks++
                    buf += dec.decode(r.value, { stream: true })
                    if (buf.length < MAX_CAPTURE_BYTES) return pump()
                    record({
                      url,
                      status: resp.status,
                      ctype,
                      kind: 'fetch-sse-capped',
                      reqHead,
                      chunks,
                      length: buf.length,
                      sampleHead: head(buf, 800),
                    })
                  })
                pump()
              } catch {
                /* capture best-effort */
              }
            }).catch(() => undefined)
          }
        } catch {
          /* never let capture break the page fetch */
        }
        return p
      }
    }

    // ---------- XMLHttpRequest 패치 (일부 사이트는 XHR 로 스트리밍) ----------
    const XP: any = w.XMLHttpRequest && w.XMLHttpRequest.prototype
    if (XP && !XP.__mcPatched) {
      XP.__mcPatched = true
      const origOpen = XP.open
      const origSend = XP.send
      XP.open = function (this: any, method: string, url: string, ...rest: any[]): any {
        try {
          this.__mcUrl = url
        } catch {
          /* ignore */
        }
        return origOpen.call(this, method, url, ...rest)
      }
      XP.send = function (this: any, ...a: any[]): any {
        try {
          const url = this.__mcUrl || ''
          if (url && looksLikeCompletion(url)) {
            this.addEventListener('loadend', () => {
              try {
                const ct = (this.getResponseHeader && this.getResponseHeader('content-type')) || ''
                let text = ''
                try {
                  text = this.responseText || ''
                } catch {
                  /* responseType !== text */
                }
                record({
                  url,
                  status: this.status,
                  ctype: ct,
                  kind: 'xhr',
                  length: text.length,
                  sampleHead: head(text, 800),
                  sampleTail: text.length > 800 ? head(text.slice(-400), 400) : undefined,
                })
              } catch {
                /* ignore */
              }
            })
          }
        } catch {
          /* ignore */
        }
        return origSend.apply(this, a)
      }
    }

    // ---------- 진단 표면 (LLM 탭 콘솔에서 직접 조회) ----------
    w.__mcNet = {
      get entries() {
        return store.slice()
      },
      // 콘솔에서 보기 좋은 요약. `window.__mcNet.dump()` 로 호출.
      dump() {
        return store.map((e) => ({
          ts: e.ts,
          llm: e.llm,
          kind: e.kind,
          status: e.status,
          ctype: e.ctype,
          len: e.length,
          chunks: e.chunks,
          url: e.url,
          head: e.sampleHead,
          tail: e.sampleTail,
          req: e.reqHead,
        }))
      },
      clear() {
        store.length = 0
      },
    }

    try {
      // 프로덕션 빌드에서 esbuild drop:console 로 제거될 수 있음 — 진단 표면은 window.__mcNet 가 본체.
      console.info('[MC-NET] interceptor installed for', llm, '— window.__mcNet.dump()')
    } catch {
      /* ignore */
    }
  } catch {
    /* 어떤 경우에도 페이지를 깨뜨리지 않는다 */
  }
}
