// 앱 아이콘 PNG 만들기 (개발자용 도구 – 앱 안에는 포함되지 않음)
// 사용: node scripts/make-icons.ts
// 3D 달콩이(웃는 얼굴) 그림을 하늘색 바탕 가운데에 놓고, 오른쪽 위에 "あ" 표시를 붙인다.
// (토익 앱 아이콘은 주황 바탕 → 폰 홈 화면에서 두 앱을 바로 구별할 수 있게)
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const otter = `data:image/webp;base64,${readFileSync('src/assets/sky/otter-front-happy.webp').toString('base64')}`

// scale: 그림이 바탕에서 차지하는 비율, round: 모서리 둥글기(%)
const html = (px: number, scale: number, round = 0) => `<style>html,body{margin:0}
.b{width:${px}px;height:${px}px;border-radius:${round}%;position:relative;background:radial-gradient(circle at 50% 38%,#d4ecff,#8ec8f5 60%,#5aa6e6);display:grid;place-items:center;overflow:hidden}
.k{position:absolute;right:${px * (0.5 - scale * 0.42)}px;top:${px * (0.5 - scale * 0.42)}px;width:${px * scale * 0.3}px;height:${px * scale * 0.3}px;border-radius:50%;background:#fff;color:#e2453c;display:grid;place-items:center;font:700 ${px * scale * 0.2}px/1 'IPAGothic','Noto Sans JP','Hiragino Sans',sans-serif;box-shadow:0 ${px * 0.01}px ${px * 0.03}px rgba(20,40,80,.25)}
img{width:${px * scale}px;height:${px * scale}px;margin-top:${px * 0.06}px}</style><div class="b"><img src="${otter}"><div class="k" lang="ja">あ</div></div>`

const targets: [string, number, number][] = [
  ['apple-touch-icon.png', 180, 1.0],
  ['pwa-192x192.png', 192, 1.0],
  ['pwa-512x512.png', 512, 1.0],
  ['pwa-512x512-maskable.png', 512, 0.78],
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, px, scale] of targets) {
  await page.setViewportSize({ width: px, height: px })
  await page.setContent(html(px, scale))
  await page.waitForTimeout(100)
  await page.screenshot({ path: `public/${name}` })
  console.log('만듦:', name)
}
// 브라우저 탭 아이콘: 작은 PNG를 SVG 안에 넣는다
await page.setViewportSize({ width: 96, height: 96 })
await page.setContent(html(96, 1.0, 22), { waitUntil: 'load' })
await page.evaluate(() => (document.body.style.background = 'transparent'))
const png = (await page.screenshot({ omitBackground: true })).toString('base64')
writeFileSync('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><image href="data:image/png;base64,${png}" width="96" height="96"/></svg>\n`)
console.log('만듦: favicon.svg')
await browser.close()
