import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { rootDir } from '../lib/http.mjs'
import { PLATFORMS } from '../lib/platforms.mjs'
import { shoot } from '../shoot.mjs'

const ROOT = rootDir()
const args = process.argv.slice(2)
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null
const doShoot = !args.includes('--no-shot')

const digest = JSON.parse(await readFile(path.join(ROOT, 'data/digest.json'), 'utf8'))

const platformDir = path.join(ROOT, 'platform-demos')
const platformShotDir = path.join(ROOT, 'platform-demos/shots')

const jobs = []

/** 删掉目录里本轮不再产出的旧页，避免残留页被误当成当前版本 */
async function prune(dir, keep = []) {
  let names = []
  try {
    names = await readdir(dir)
  } catch {
    return
  }
  const keepSet = new Set(keep)
  for (const name of names) {
    if (keepSet.has(name) || !/\.(html|png)$/.test(name)) continue
    await unlink(path.join(dir, name)).catch(() => {})
  }
}

// 四平台成品
if (!only || only === 'platform' || Object.keys(PLATFORMS).includes(only)) {
  const { renderPlatform } = await import('./templates/platform.mjs')
  const { measurePlatforms } = await import('../measure.mjs')
  // 先实测真实排版高度，再按像素分页，避免估算误差导致溢出或留死白
  const metricsAll = await measurePlatforms(digest)
  await mkdir(platformShotDir, { recursive: true })
  const keepShots = []
  for (const key of Object.keys(PLATFORMS)) {
    if (only && only !== 'platform' && only !== key) continue
    const platform = PLATFORMS[key]
    const pages = renderPlatform(key, digest, metricsAll[key])
    const dir = path.join(platformDir, key)
    await mkdir(dir, { recursive: true })
    await prune(dir, pages.map((page) => `${page.name}.html`))
    for (const page of pages) {
      const file = path.join(dir, `${page.name}.html`)
      await writeFile(file, page.html, 'utf8')
      jobs.push({
        file,
        out: path.join(platformShotDir, `${key}-${page.name}.png`),
        width: platform.canvas.width,
        height: platform.canvas.height,
      })
      keepShots.push(`${key}-${page.name}.png`)
    }
    console.log(`${platform.label}: ${pages.length} 页 · ${platform.canvas.width}×${platform.canvas.height} · 按内容动态分页`)
  }
  // 只保留本轮真正生成的那几张图，旧版残留的页会被当成本期内容
  // 单平台模式不清扫，否则会把其他平台的图删掉
  if (!only || only === 'platform') await prune(platformShotDir, keepShots)
}

if (doShoot && jobs.length) {
  await shoot(jobs, { scale: 1 })
  for (const job of jobs) console.log(`png  → ${path.relative(ROOT, job.out)}`)
}

// 预览页：把四平台所有页汇总成可浏览的 index.html
if (!only || only === 'platform' || Object.keys(PLATFORMS).includes(only)) {
  const { buildWeb } = await import('../web.mjs')
  await buildWeb(digest)
  if (!only || only === 'platform' || only === 'douyin') {
    const { buildDouyinBot } = await import('../douyin-bot.mjs')
    await buildDouyinBot(digest)
  }
}
