import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { rootDir } from '../lib/http.mjs'
import { PLATFORMS } from '../lib/platforms.mjs'
import { shoot } from '../shoot.mjs'

const ROOT = rootDir()
const args = process.argv.slice(2)
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null
const doShoot = !args.includes('--no-shot')

const digest = JSON.parse(await readFile(path.join(ROOT, 'data/digest.json'), 'utf8'))

const DIRECTIONS = [
  { id: 'd1-headline', name: '方向一 · 纸面头版', module: './templates/headline.mjs', frames: ['cover', 'news', 'hot'] },
  { id: 'd2-dashboard', name: '方向二 · 数据仪表', module: './templates/dashboard.mjs', frames: ['cover', 'hot'] },
  { id: 'd3-cards', name: '方向三 · 卡册', module: './templates/cards.mjs', frames: ['cover', 'cards'] },
]

const demoDir = path.join(ROOT, 'design-demos')
const shotDir = path.join(ROOT, 'design-demos/shots')
const platformDir = path.join(ROOT, 'platform-demos')
const platformShotDir = path.join(ROOT, 'platform-demos/shots')
await mkdir(demoDir, { recursive: true })
await mkdir(shotDir, { recursive: true })

const jobs = []

// 方向稿（保留，用于对比）
if (!only || only.startsWith('d')) {
  for (const direction of DIRECTIONS) {
    if (only && !direction.id.startsWith(only)) continue
    const module = await import(direction.module)
    for (const frame of direction.frames) {
      const render = module[frame]
      if (typeof render !== 'function') continue
      const html = render(digest)
      const file = path.join(demoDir, `${direction.id}-${frame}.html`)
      await writeFile(file, html, 'utf8')
      jobs.push({ file, out: path.join(shotDir, `${direction.id}-${frame}.png`), width: 1080, height: 1440 })
      console.log(`html → ${path.relative(ROOT, file)}`)
    }
  }
}

// 四平台成品
if (!only || only === 'platform' || Object.keys(PLATFORMS).includes(only)) {
  const { renderPlatform } = await import('./templates/platform.mjs')
  const { measurePlatforms } = await import('../measure.mjs')
  // 先实测真实排版高度，再按像素分页，避免估算误差导致溢出或留死白
  const metricsAll = await measurePlatforms(digest)
  await mkdir(platformShotDir, { recursive: true })
  for (const key of Object.keys(PLATFORMS)) {
    if (only && only !== 'platform' && only !== key) continue
    const platform = PLATFORMS[key]
    const pages = renderPlatform(key, digest, metricsAll[key])
    const dir = path.join(platformDir, key)
    await mkdir(dir, { recursive: true })
    for (const page of pages) {
      const file = path.join(dir, `${page.name}.html`)
      await writeFile(file, page.html, 'utf8')
      jobs.push({
        file,
        out: path.join(platformShotDir, `${key}-${page.name}.png`),
        width: platform.canvas.width,
        height: platform.canvas.height,
      })
    }
    console.log(`${platform.label}: ${pages.length} 页 · ${platform.canvas.width}×${platform.canvas.height} · 按内容动态分页`)
  }
}

if (doShoot && jobs.length) {
  await shoot(jobs, { scale: 1 })
  for (const job of jobs) console.log(`png  → ${path.relative(ROOT, job.out)}`)
}

// 预览页：把四平台所有页汇总成可浏览的 index.html
if (!only || only === 'platform' || Object.keys(PLATFORMS).includes(only)) {
  const { buildWeb } = await import('../web.mjs')
  await buildWeb(digest)
}
