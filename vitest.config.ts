import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

// 순수 로직(브라우저/chrome API 비의존) 단위 테스트 전용 설정.
// 별도 파일로 두어 crx(@crxjs) 플러그인을 끌어오지 않게 한다(vite.config.ts 미병합).
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
