import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { loadBrief, loadHot, loadWeather, loadHistory, loadMoyu } from './lib/api.mjs'
import { attachSources } from './lib/enrich.mjs'
import { rootDir } from './lib/http.mjs'

const args = process.argv.slice(2)
const command = args[0] || 'fetch'
const flag = (name, fallback) => {
  const at = args.indexOf(`--${name}`)
  return at === -1 ? fallback : args[at + 1]
}
const has = (name) => args.includes(`--${name}`)

async function settle(label, task) {
  try {
    return { ok: true, label, value: await task }
  } catch (error) {
    console.warn(`[warn] ${label}: ${error.message}`)
    return { ok: false, label, value: null }
  }
}

async function fetchDigest() {
  const city = flag('city', '上海')
  const force = has('force')
  const limit = Number(flag('limit', 10))

  const [brief, weather, history, moyu, ...hot] = await Promise.all([
    settle('brief', loadBrief({ force })),
    settle('weather', loadWeather(city, { force })),
    settle('history', loadHistory({ force })),
    settle('moyu', loadMoyu({ force })),
    settle('weibo', loadHot('weibo', { force, limit })),
    settle('zhihu', loadHot('zhihu', { force, limit })),
    settle('bili', loadHot('bili', { force, limit })),
    settle('douyin', loadHot('douyin', { force, limit })),
  ])

  const briefData = brief.value
  const hotLists = hot.filter((entry) => entry.ok).map((entry) => entry.value)
  const newsWithSources = briefData ? attachSources(briefData.news, hotLists) : []
  const digest = {
    meta: {
      generatedAt: new Date().toISOString(),
      date: briefData?.date || new Date().toISOString().slice(0, 10),
      weekday: briefData?.weekday || '',
      lunar: briefData?.lunar || '',
      city,
      attribution: '正文与热榜均来自 60s 开放 API；每条来源为原文署名或热榜交叉命中结果',
      sources: Object.fromEntries(
        [brief, weather, history, moyu, ...hot].map((entry) => [
          entry.label,
          entry.ok ? entry.value.cacheState : 'failed',
        ]),
      ),
    },
    brief: briefData ? { ...briefData, news: newsWithSources } : briefData,
    weather: weather.value,
    hot: hotLists,
    history: history.value,
    moyu: moyu.value,
  }

  const outDir = path.join(rootDir(), 'data')
  await mkdir(outDir, { recursive: true })
  const file = path.join(outDir, 'digest.json')
  await writeFile(file, JSON.stringify(digest, null, 2), 'utf8')

  const newsCount = digest.brief?.news.length ?? 0
  const hotCount = digest.hot.reduce((sum, list) => sum + list.items.length, 0)
  console.log(`digest → ${file}`)
  console.log(`  早报 ${newsCount} 条 · 热榜 ${digest.hot.length} 源 ${hotCount} 条 · 天气 ${digest.weather ? 'ok' : 'missing'}`)
  return digest
}

if (command === 'fetch') {
  fetchDigest().catch((error) => {
    console.error('fetch failed:', error.message)
    process.exitCode = 1
  })
} else {
  console.log('usage: node src/cli.mjs fetch [--city 上海] [--limit 10] [--force]')
}
