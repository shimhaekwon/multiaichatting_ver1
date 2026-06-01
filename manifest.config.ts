import { defineManifest } from '@crxjs/vite-plugin'

export default defineManifest(async () => {
  return {
    manifest_version: 3,
    name: '__MSG_appName__',
    description: '__MSG_appDesc__',
    default_locale: 'en',
    version: '1.45.7',
    icons: {
      '16': 'src/assets/icon.png',
      '32': 'src/assets/icon.png',
      '48': 'src/assets/icon.png',
      '128': 'src/assets/icon.png',
    },
    background: {
      service_worker: 'src/background/index.ts',
      type: 'module',
    },
    action: {},
    host_permissions: [
      'https://chatgpt.com/',
      'https://chat.openai.com/',
      'https://claude.ai/',
      'https://*.perplexity.ai/',
      'https://gemini.google.com/',
      'https://chat.deepseek.com/',
      'https://grok.com/',
    ],
    optional_host_permissions: ['https://*/*', 'wss://*/*'],
    permissions: ['storage', 'unlimitedStorage', 'downloads', 'scripting'],
    content_scripts: [
      {
        matches: [
          'https://chatgpt.com/*',
          'https://chat.openai.com/*',
          'https://claude.ai/*',
          'https://*.perplexity.ai/*',
          'https://gemini.google.com/*',
          'https://chat.deepseek.com/*',
          'https://grok.com/*',
        ],
        js: ['src/content-script/dom-adapter.ts'],
      },
    ],
    commands: {
      'open-app': {
        suggested_key: {
          default: 'Alt+J',
          windows: 'Alt+J',
          linux: 'Alt+J',
          mac: 'Command+J',
        },
        description: 'Open ChatHub app',
      },
    },
    // side_panel 제거 (app.html 탭 메인)
    // declarative_net_request 제거 (전 봇 DOM이라 DNR 불필요)
  }
})
