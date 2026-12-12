/**
 * 真实新闻源抓取层。
 *
 * 这里不调用任何「新闻聚合 API」，而是直接读新闻机构自己发布的 RSS：
 * 中新网各频道、IT之家、36氪、开源中国、少数派、Solidot、B 站排行。
 * 拿到的就是编辑签发出来的标题、导语、原文链接和发布时间，来源可核。
 */

import { getText } from './http.mjs'

/**
 * 源清单。
 * weight 影响排序权重，cap 限制单个源在一期里最多占几条，
 * tier 区分硬新闻与轻内容——早报默认只用 hard，轻内容要显式 --light 才进。
 */
export const SOURCES = [
  // —— 时政 / 国内 ——
  { id: 'chinanews-gn', name: '中新网', channel: '国内', tier: 'hard', url: 'https://www.chinanews.com.cn/rss/china.xml', weight: 1.0, cap: 3 },
  { id: 'chinanews-scroll', name: '中新网', channel: '要闻', tier: 'hard', url: 'https://www.chinanews.com.cn/rss/scroll-news.xml', weight: 1.05, cap: 4 },
  // —— 国际 ——
  { id: 'chinanews-gj', name: '中新网', channel: '国际', tier: 'hard', url: 'https://www.chinanews.com.cn/rss/world.xml', weight: 0.95, cap: 3 },
  // —— 财经 ——
  { id: 'chinanews-cj', name: '中新网', channel: '财经', tier: 'hard', url: 'https://www.chinanews.com.cn/rss/finance.xml', weight: 0.9, cap: 2 },
  { id: '36kr', name: '36氪', channel: '商业', tier: 'hard', url: 'https://rsshub.rssforever.com/36kr/newsflashes', weight: 0.85, cap: 3 },
  // —— 社会 ——
  { id: 'chinanews-sh', name: '中新网', channel: '社会', tier: 'hard', url: 'https://www.chinanews.com.cn/rss/society.xml', weight: 0.8, cap: 2 },
  // —— 科技 ——
  { id: 'ithome', name: 'IT之家', channel: '科技', tier: 'hard', url: 'https://www.ithome.com/rss/', weight: 0.8, cap: 4 },
  { id: 'solidot', name: 'Solidot', channel: '科技', tier: 'hard', url: 'https://www.solidot.org/index.rss', weight: 0.7, cap: 2 },
  // —— 体育 ——
  { id: 'chinanews-ty', name: '中新网', channel: '体育', tier: 'hard', url: 'https://www.chinanews.com.cn/rss/sports.xml', weight: 0.6, cap: 1 },
  // —— 轻内容：技术发版 / 数字生活，不进默认早报 ——
  { id: 'oschina', name: '开源中国', channel: '技术', tier: 'light', url: 'https://www.oschina.net/news/rss', weight: 0.6, cap: 2 },
  { id: 'sspai', name: '少数派', channel: '数字生活', tier: 'light', url: 'https://sspai.com/feed', weight: 0.6, cap: 2 },
]

export const CHANNEL_ORDER = ['要闻', '国内', '国际', '财经', '商业', '科技', '社会', '体育', '技术', '数字生活']

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }

function decodeEntities(text = '') {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+|#\d+);/gi, (all, key) => ENTITY[key] ?? all)
}

/** 去掉 CDATA 包裹、HTML 标签、多余空白。注意顺序：先反转义，再剥标签（RSS 常把 HTML 转义两次） */
function plainText(raw = '') {
  let text = String(raw)
  const cdata = text.match(/<!\[CDATA\[([\s\S]*?)\]\]>/)
  if (cdata) text = cdata[1]
  for (let pass = 0; pass < 2; pass += 1) {
    text = decodeEntities(text)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  }
  return decodeEntities(text)
    .replace(/\s+/g, ' ')
    // 标签替换成空格会在中文之间留下空隙，收掉
    .replace(/([\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])/g, '$1')
    .trim()
}

function pickTag(block, tags) {
  for (const tag of tags) {
    const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i')
    const hit = block.match(re)
    if (hit) {
      const value = plainText(hit[1])
      if (value) return value
    }
  }
  return ''
}

/** 从 Atom 的 <link href> 里取原文地址 */
function pickLink(block) {
  const plain = block.match(/<link(?:\s[^>]*)?>([\s\S]*?)<\/link>/i)
  if (plain && plainText(plain[1])) return plainText(plain[1])
  const href = block.match(/<link[^>]*href=["']([^"']+)["']/i)
  return href ? decodeEntities(href[1]) : ''
}

/** 解析 RSS 2.0 / Atom，返回原始条目数组 */
export function parseFeed(xml = '') {
  const blocks = xml.match(/<(item|entry)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi) || []
  return blocks.map((block) => ({
    title: pickTag(block, ['title']),
    summary: pickTag(block, ['description', 'summary', 'content:encoded', 'content']),
    link: pickLink(block),
    publishedAt: pickTag(block, ['pubDate', 'published', 'updated', 'dc:date']),
  }))
}

/**
 * 摘要：取导语里信息量最大的一句，压到 ~76 字。
 * 只做删减，不改写，不编造——每句话都能在原文里找到。
 */
export function condense(summary = '', title = '') {
  let text = String(summary || '').trim()
  if (!text) return ''

  // 「IT之家 12 月 12 日消息，」「中新网12月12日电 」这类站点头
  text = text.replace(/^[\s，,。、]+/, '')
  text = text.replace(/^[^，。]{0,14}?站?\s*\d{1,2}\s*月\s*\d{1,2}\s*日\s*(?:消息|电|讯)\s*[，,、]?\s*/, '')
  text = text.replace(/^[（(]\s*[^（()）]{0,16}\s*[)）]\s*/, '')
  // 「据XX社报道，」「据美国方面消息，」
  text = text.replace(/^据[^，。；、]{2,20}(?:报道|消息|介绍|称)\s*[，,、]\s*/, '')
  // 尾巴上的署名
  text = text.replace(/[（(][^（()）]{0,12}(?:摄|图|供图|记者)[)）]\s*$/, '')
  text = text.replace(/^[\s，,。、]+/, '')

  // 与标题几乎一致时没有增量信息
  if (similarity(bigrams(text), bigrams(title)) > 0.85) return ''
  if (text.length < 14) return ''
  if (text.length <= 76) return text

  const head = text.slice(0, 84)
  const stop = Math.max(head.lastIndexOf('。'), head.lastIndexOf('；'))
  if (stop >= 24) return head.slice(0, stop + 1)
  return `${text.slice(0, 72)}…`
}

/** 中文 2-gram，用于去重与相似度 */
function bigrams(text = '') {
  const clean = String(text).replace(/[\s，。、；：""''（）《》【】·,.;:!?—\-—]/g, '')
  const set = new Set()
  for (let i = 0; i < clean.length - 1; i += 1) set.add(clean.slice(i, i + 2))
  return set
}

function similarity(a, b) {
  if (!a.size || !b.size) return 0
  let shared = 0
  for (const gram of a) if (b.has(gram)) shared += 1
  return shared / Math.min(a.size, b.size)
}

/** 原文链接归一：去协议差异、去 query、去尾斜杠，避免同稿不同链 */
function normalizeLink(link = '') {
  return String(link)
    .replace(/^http:\/\//, 'https://')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '')
    .toLowerCase()
}

/**
 * 同一条新闻常被同一家媒体发在不同频道（要闻/国内各发一次），
 * 也可能被不同站点转载。链接相同或标题高度相似即视为同一条。
 * 传入前应先按分数排序，这样保留的是权重最高的那条。
 */
export function dedupe(items = []) {
  const kept = []
  const keptGrams = []
  const keptLinks = new Set()

  for (const item of items) {
    const link = normalizeLink(item.link)
    if (link && keptLinks.has(link)) continue

    const grams = bigrams(item.title)
    let duplicate = false
    for (let i = 0; i < kept.length; i += 1) {
      if (similarity(grams, keptGrams[i]) >= 0.66) {
        duplicate = true
        break
      }
    }
    if (duplicate) continue

    kept.push(item)
    keptGrams.push(grams)
    if (link) keptLinks.add(link)
  }
  return kept
}

function relativeHours(publishedAt, now = Date.now()) {
  const time = Date.parse(publishedAt)
  if (Number.isNaN(time)) return 12
  return Math.max(0, (now - time) / 36e5)
}

/**
 * 抓一个源。任何失败都只影响这一个源，不影响整体。
 * @returns {Promise<{source:object, items:object[], error?:string}>}
 */
export async function fetchSource(source) {
  try {
    const xml = await getText(source.url, { timeout: 15000 })
    const raw = parseFeed(xml)
    const items = raw
      .filter((entry) => entry.title && entry.link)
      .map((entry) => {
        const summary = condense(entry.summary, entry.title)
        return {
          title: entry.title.replace(/\s+/g, ' ').trim().slice(0, 120),
          summary,
          link: entry.link,
          publishedAt: entry.publishedAt ? new Date(entry.publishedAt).toISOString() : '',
          source: source.name,
          sourceId: source.id,
          channel: source.channel,
          weight: source.weight,
        }
      })
      .filter((entry) => !/^(广告|推广|招聘)/.test(entry.title))
    return { source, items }
  } catch (error) {
    return { source, items: [], error: error.message }
  }
}

/** 从原文页读 og:description / meta description，作为 RSS 缺导语时的补位 */
async function fetchLead(link) {
  const html = await getText(link, { timeout: 12000, ttl: 24 * 3600_000 })
  const patterns = [
    /<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']{20,400})["']/i,
    /<meta[^>]+content=["']([^"']{20,400})["'][^>]*property=["']og:description["']/i,
    /<meta[^>]+name=["']description["'][^>]*content=["']([^"']{20,400})["']/i,
    /<meta[^>]+content=["']([^"']{20,400})["'][^>]*name=["']description["']/i,
  ]
  for (const pattern of patterns) {
    const hit = html.match(pattern)
    if (hit) {
      const text = decodeEntities(hit[1]).replace(/\s+/g, ' ').trim()
      if (text.length >= 20) return text
    }
  }
  return ''
}

/**
 * 给缺导语的条目补抓原文摘要。只处理空档，最多 maxLookups 条，
 * 并发 4，单个失败不影响整条新闻（标题本身已经能独立成句）。
 */
export async function hydrateLeads(items = [], { maxLookups = 8, concurrency = 4 } = {}) {
  const targets = items.filter((item) => !item.summary && item.link).slice(0, maxLookups)
  if (!targets.length) return items

  let cursor = 0
  let filled = 0
  const worker = async () => {
    while (cursor < targets.length) {
      const item = targets[cursor]
      cursor += 1
      try {
        const lead = await fetchLead(item.link)
        if (lead) {
          item.summary = condense(lead, item.title)
          if (item.summary) filled += 1
        }
      } catch {
        // 抓不到就保持只有标题，不编造
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker))
  return Object.assign(items, { leadsFilled: filled })
}

/**
 * 合成一期要闻：
 * 1. 并发抓所有源
 * 2. 按「新鲜度 × 源权重」打分
 * 3. 去重（保留分高的那条）
 * 4. 先按质量取七成，再按频道覆盖补齐，避免一期全是国际或全被小众源占位
 */
export async function collectNews({ limit = 16, sources = SOURCES, tiers = ['hard'] } = {}) {
  const active = sources.filter((source) => tiers.includes(source.tier || 'hard'))
  const settled = await Promise.all(active.map((source) => fetchSource(source)))
  const failures = settled.filter((entry) => entry.error).map((entry) => ({
    source: entry.source.name,
    channel: entry.source.channel,
    error: entry.error,
  }))

  const all = settled.flatMap((entry) => entry.items)
  const now = Date.now()
  const scored = all
    .map((item) => {
      const age = relativeHours(item.publishedAt, now)
      const recency = Math.exp(-age / 16) // 16 小时半衰：过了夜的新闻自然下沉
      return { ...item, ageHours: Number(age.toFixed(1)), score: recency * item.weight }
    })
    .sort((a, b) => b.score - a.score)

  const fresh = dedupe(scored)

  const capOf = (id) => active.find((s) => s.id === id)?.cap ?? 3
  const perSource = new Map()
  const perMedia = new Map()
  const perChannel = new Map()
  const CHANNEL_MAX = 3 // 单一频道最多三条，防止一期变成国际版
  // 单家媒体最多占 65%，保证一期里至少有三四家在说话
  const MEDIA_MAX = Math.max(6, Math.ceil(limit * 0.65))
  const picked = []

  const take = (item) => {
    picked.push(item)
    perSource.set(item.sourceId, (perSource.get(item.sourceId) || 0) + 1)
    perMedia.set(item.source, (perMedia.get(item.source) || 0) + 1)
    perChannel.set(item.channel, (perChannel.get(item.channel) || 0) + 1)
  }
  const blocked = (item) =>
    (perSource.get(item.sourceId) || 0) >= capOf(item.sourceId) ||
    (perMedia.get(item.source) || 0) >= MEDIA_MAX ||
    (perChannel.get(item.channel) || 0) >= CHANNEL_MAX

  // 阶段 A：按质量直接取 75%
  const quotaA = Math.ceil(limit * 0.75)
  for (const item of fresh) {
    if (picked.length >= quotaA) break
    if (blocked(item)) continue
    take(item)
  }

  // 阶段 B：按频道覆盖补齐，优先还没出现过的频道
  const covered = new Set(picked.map((item) => item.channel))
  const remaining = fresh.filter((item) => !picked.includes(item))
  const order = [...CHANNEL_ORDER, ...[...new Set(remaining.map((item) => item.channel))].filter(
    (channel) => !CHANNEL_ORDER.includes(channel),
  )]

  for (const channel of order) {
    if (picked.length >= limit) break
    if (covered.has(channel)) continue
    const candidate = remaining.find((item) => item.channel === channel && !blocked(item))
    if (candidate) {
      take(candidate)
      covered.add(channel)
    }
  }

  // 阶段 C：还有余位就按分数继续填
  for (const item of fresh) {
    if (picked.length >= limit) break
    if (picked.includes(item) || blocked(item)) continue
    take(item)
  }

  // 输出按分类聚拢，同一频道连着走，读起来不像随机拼盘
  picked.sort((a, b) => {
    const ai = CHANNEL_ORDER.indexOf(a.channel)
    const bi = CHANNEL_ORDER.indexOf(b.channel)
    if (ai !== bi) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
    return b.score - a.score
  })

  return {
    items: picked,
    failures,
    stats: {
      sources: active.length,
      ok: active.length - failures.length,
      raw: all.length,
      afterDedupe: fresh.length,
      picked: picked.length,
    },
  }
}
