/**
 * 来源补全：60s 早报只给纯文本，不带媒体署名。
 * 这里用两条**可验证**的线索补：
 *   1. 正文前缀里的发布主体（"中央气象台：" / "发改委："），原文真实存在。
 *   2. 与四个平台热榜做标题交叉匹配，命中则标出平台与排名，可回查。
 * 两条都没有时不编造媒体名，只标早报自身条号。
 */

const ISSUER = /^([\u4e00-\u9fa5A-Za-z0-9·]{2,14})[：:]/

// 明显是时间/数字开头的片段不是发布主体
const NOT_ISSUER = /^(\d+|第|据|从|在|对|和|与|及|为|是)/

export function extractIssuer(text = '') {
  const match = String(text).match(ISSUER)
  if (!match) return ''
  const name = match[1].trim()
  if (NOT_ISSUER.test(name)) return ''
  // "英国气象局预测" 这类带动词的收一下尾
  return name.replace(/(预测|表示|宣布|发布|通报|称)$/, '')
}

/** 中文 2-gram 集合，跳过标点与空白 */
function bigrams(text = '') {
  const chars = String(text)
    .replace(/[\s，。、；：""''（）《》【】·,.;:!?"'()\[\]]/g, '')
    .split('')
  const out = new Set()
  for (let i = 0; i < chars.length - 1; i += 1) out.add(chars[i] + chars[i + 1])
  return out
}

/**
 * 新闻与热榜条目的相似度：共享 2-gram 数 / 较短一方总量。
 * 阈值偏保守，宁可漏标也不张冠李戴（例如把"女子霸座"匹配到"女子逆行"）。
 */
function similarity(a, b) {
  const sa = bigrams(a)
  const sb = bigrams(b)
  if (!sa.size || !sb.size) return 0
  let shared = 0
  for (const gram of sa) if (sb.has(gram)) shared += 1
  const base = Math.min(sa.size, sb.size)
  return { ratio: shared / base, shared }
}

const MATCH_RATIO = 0.42
const MATCH_SHARED = 6

export function attachSources(news = [], hotLists = []) {
  return news.map((entry) => {
    const issuer = extractIssuer(entry.text)
    let platform = ''
    let rank = 0
    let best = { ratio: 0, shared: 0 }

    for (const list of hotLists) {
      for (const item of list.items ?? []) {
        const score = similarity(entry.text, item.title)
        if (score.shared >= MATCH_SHARED && score.ratio > best.ratio) {
          best = score
          platform = list.short || list.label || ''
          rank = item.rank
        }
      }
    }

    const hit = best.ratio >= MATCH_RATIO
    return {
      ...entry,
      issuer,
      platform: hit ? platform : '',
      rank: hit ? rank : 0,
      sourceText: hit
        ? [issuer, `${platform}热搜 #${rank}`].filter(Boolean).join(' · ')
        : issuer || '60s 早报',
      sourceKind: hit ? 'hot' : issuer ? 'issuer' : 'feed',
    }
  })
}
