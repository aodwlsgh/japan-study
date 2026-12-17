import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// GitHub Pages 주소가 https://aodwlsgh.github.io/japan-study/ 이므로
// 모든 파일 경로 앞에 /japan-study/ 를 붙인다.
const BASE = '/japan-study/'

export default defineConfig({
  base: BASE,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_ID__: JSON.stringify((process.env.GITHUB_SHA ?? 'local').slice(0, 7)),
  },
  build: {
    // 학습 콘텐츠 덩어리(모든 레슨 글자)는 커도 괜찮다: 압축하면 약 120KB이고 한 번 받으면 폰에 저장된다.
    // 콘텐츠가 더 늘어 900KB를 넘으면 그때 단계별로 나누는 것을 생각한다.
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        // 앱 파일을 세 덩어리로 나눈다: 화면 코드 / React(앱의 뼈대 도구) / 학습 콘텐츠(문제·단어)
        // → 문제만 바뀐 업데이트 때 폰이 전부를 새로 받지 않아도 되고, "파일이 너무 크다" 경고도 사라진다.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'content', test: /[\\/]content[\\/].*\.json$/ },
          ],
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: '달콩이 일본어 코치',
        short_name: '달콩이일본어',
        description: '왕초보를 위한 게임처럼 즐거운 일본어 코칭 앱',
        lang: 'ko',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f3f5f8',
        theme_color: '#f3f5f8',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,woff2}'],
        // 공부 알림을 받는 코드 (public/push-sw.js)
        importScripts: ['push-sw.js'],
        // 친구에게 보내는 설치 안내 페이지는 앱이 아니라서 오프라인 저장과 "앱 화면으로 바꾸기"에서 뺀다
        globIgnores: ['samsung.html'],
        navigateFallbackDenylist: [/samsung\.html$/],
      },
    }),
  ],
})
