import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { collectNews, hydrateLeads, SOURCES } from './lib/news.mjs'
import { rootDir } from './lib/http.mjs'

const args = process.argv.slice(2)
const command = args[0] || 'fetch'
const flag = (name, fallback) => {
  const at = args.indexOf(`--${name}`)
  return at === -1 ? fallback : args[at + 1]
}
const has = (name) => args.includes(`--${name}`)

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

function timeLabel(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

/**
 * 合成一期要闻。每条都能点回原文：
 * text 用标题，detail 用原文导语删减，sourceText 写源与频道。
 */
async function fetchDigest() {
  const limit = Number(flag('limit', 16))
  const tiers = has('light') ? ['hard', 'light'] : ['hard']
  const { items, failures, stats } = await collectNews({ limit, tiers })
  // RSS 里缺导语的条目，回原文页补一次，补不到就只留标题
  await hydrateLeads(items, { maxLookups: has('no-lead') ? 0 : 8 })

  const now = new Date()
  const news = items.map((item, index) => ({
    index: index + 1,
    text: item.title,
    detail: item.summary,
    link: item.link,
    source: item.source,
    channel: item.channel,
    publishedAt: item.publishedAt,
    timeLabel: timeLabel(item.publishedAt),
    ageHours: item.ageHours,
    sourceText: [item.source, item.channel].filter(Boolean).join(' · '),
  }))

  const digest = {
    meta: {
      generatedAt: now.toISOString(),
      date: now.toISOString().slice(0, 10),
      weekday: WEEKDAYS[now.getDay()],
      count: news.length,
      updatedLabel: timeLabel(now.toISOString()),
      sourceCount: stats.ok,
      mediaCount: new Set(news.map((item) => item.source)).size,
      stats,
      failures,
      attribution: '标题与导语均抓自新闻机构自己发布的 RSS，未改写、未编造；每条附原文链接',
    },
    brief: {
      news,
      sources: SOURCES.filter((item) => tiers.includes(item.tier || 'hard')).map(
        ({ id, name, channel, url }) => ({ id, name, channel, url }),
      ),
    },
  }

  const outDir = path.join(rootDir(), 'data')
  await mkdir(outDir, { recursive: true })
  const file = path.join(outDir, 'digest.json')
  await writeFile(file, JSON.stringify(digest, null, 2), 'utf8')

  console.log(`digest → ${file}`)
  console.log(
    `  ${news.length} 条 · 源 ${stats.ok}/${stats.sources} · 原始 ${stats.raw} → 去重 ${stats.afterDedupe}`,
  )
  if (failures.length) {
    console.log(`  失败源：${failures.map((f) => `${f.source}/${f.channel}`).join('、')}`)
  }
  const channels = [...new Set(news.map((item) => item.channel))]
  console.log(`  覆盖频道：${channels.join(' / ')}`)
  return digest
}

if (command === 'fetch') {
  fetchDigest().catch((error) => {
    console.error('fetch failed:', error.message)
    process.exitCode = 1
  })
} else {
  console.log('usage: node src/cli.mjs fetch [--limit 16]')
}
