const { chromium } = require('playwright')
const fs = require('fs')
;(async () => {
  const only = process.argv[2] ? process.argv[2].split(',') : null
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage()
  const errs = []
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4180/index.html')
  await p.waitForFunction(() => window.ready, null, { timeout: 30000 }).catch(() => {})
  if (errs.length) { console.log(errs); process.exit(1) }
  const names = await p.evaluate(() => Object.keys(window.assets))
  fs.mkdirSync('out', { recursive: true })
  const manifest = fs.existsSync('out/manifest.json') ? JSON.parse(fs.readFileSync('out/manifest.json')) : {}
  for (const n of names) {
    if (only && !only.includes(n)) continue
    const t = Date.now()
    const r = await p.evaluate((n) => window.assets[n](), n)
    fs.writeFileSync(`out/${n}.webp`, Buffer.from(r.url.split(',')[1], 'base64'))
    manifest[n] = { w: r.w, h: r.h, anchors: r.anchors }
    console.log(n, r.w + 'x' + r.h, Math.round(fs.statSync(`out/${n}.webp`).size / 1024) + 'KB', (Date.now() - t) + 'ms', JSON.stringify(r.anchors))
  }
  fs.writeFileSync('out/manifest.json', JSON.stringify(manifest, null, 1))
  if (errs.length) console.log(errs)
  await b.close()
})()
