/**
 * 四个平台的画布规格。
 * 每个数字都对应平台自身的硬约束，不是把同一张图换个尺寸：
 *   - 微信：公众号/朋友圈组图，3:4 点开不变形，正文可多放
 *   - 小红书：轮播强制 3:4，首图必须先给钩子
 *   - 抖音：图文模式 9:16，底部约 400px 被文案与操作栏遮挡，右侧留按钮位
 *   - QQ：群链接卡缩略图只有 200px 宽，缩到最小也要读得清
 */

export const PLATFORMS = {
  wechat: {
    key: 'wechat',
    label: '微信',
    sub: '公众号图文 / 朋友圈组图',
    canvas: { width: 1080, height: 1440 },
    safe: { top: 60, right: 68, bottom: 48, left: 68 },
    body: 36,
    ratioNote: '3:4',
    copy: '长图内嵌不变形，适合一次看完',
  },
  xhs: {
    key: 'xhs',
    label: '小红书',
    sub: '笔记首图 / 轮播',
    canvas: { width: 1080, height: 1440 },
    safe: { top: 64, right: 76, bottom: 56, left: 76 },
    body: 36,
    ratioNote: '3:4',
    copy: '轮播首图带钩子，内页逐条展开',
  },
  douyin: {
    key: 'douyin',
    label: '抖音',
    sub: '图文模式',
    canvas: { width: 1080, height: 1920 },
    // 底部 400px 被文案/音乐/操作栏遮挡，右侧 170px 是点赞按钮列
    safe: { top: 180, right: 170, bottom: 340, left: 72 },
    body: 44,
    ratioNote: '9:16',
    // 9:16 竖屏：大标题会吃掉半屏，改成一屏放五条，靠字号而不是标题撑视觉
    coverLead: false,
    copy: '字号放大一档，单屏三条不抢注意力',
  },
  qq: {
    key: 'qq',
    label: 'QQ',
    sub: '群分享卡片',
    canvas: { width: 1080, height: 1080 },
    safe: { top: 64, right: 72, bottom: 56, left: 72 },
    body: 42,
    ratioNote: '1:1',
    // 群卡片缩略到 200px 宽，天气与远景信息在这个尺寸下不可读，省掉
    showWeather: false,
    copy: '缩到 200px 宽仍要认得出标题',
  },
}

export const platformList = Object.values(PLATFORMS)

/** 单条新闻的预估高度（px）：按字宽折算行数，再加来源注与上下留白 */
function estimateHeight(entry, platform, widthCap, scale = 1) {
  const { body } = platform
  const charsPerLine = Math.max(6, Math.floor(widthCap / (body * scale)))
  const lines = Math.ceil(String(entry.text).length / charsPerLine)
  return lines * body * scale * 1.5 + body * 1.35
}

/**
 * 按真实可容纳高度分页。
 * 传入 metrics（measure.mjs 量的真实高度）时用真值；缺省时回落到字宽估算。
 * @returns {{rows:object[], lead:object|null, isCover:boolean}[]}
 */
export function paginateByHeight(news = [], platform, metrics = null) {
  if (!news.length) return []

  // ---------- 真实高度分页 ----------
  if (metrics && metrics.availCover > 0 && metrics.heights?.length === news.length) {
    const { availCover, availList, heights } = metrics
    const usesLead = platform.coverLead !== false

    const fill = (indexes, limit, target) => {
      const out = []
      let cur = []
      let used = 0
      for (const idx of indexes) {
        const h = heights[idx]
        if (cur.length && (used + h > limit || (target && used >= target))) {
          out.push(cur)
          cur = []
          used = 0
        }
        cur.push(idx)
        used += h
      }
      if (cur.length) out.push(cur)
      return out
    }

    // 封面：头条占位已由 availCover 扣掉，这里只装正文；无头条时直接用内页容量
    const coverLimit = usesLead ? availCover : availList
    const coverIdx = []
    let used = 0
    for (let i = usesLead ? 1 : 0; i < news.length; i += 1) {
      if (coverIdx.length && used + heights[i] > coverLimit) break
      coverIdx.push(i)
      used += heights[i]
    }

    const restIdx = []
    for (let i = coverIdx[coverIdx.length - 1] + 1; i < news.length; i += 1) restIdx.push(i)
    const restSum = restIdx.reduce((sum, i) => sum + heights[i], 0)
    const restPages = Math.max(1, Math.ceil(restSum / availList))
    const target = restSum / restPages
    const packed = restIdx.length ? fill(restIdx, availList, target) : []

    const pages = [
      { rows: coverIdx.map((i) => news[i]), lead: usesLead ? news[0] : null, isCover: true },
    ]
    for (const idxs of packed) pages.push({ rows: idxs.map((i) => news[i]), lead: null, isCover: false })
    return pages
  }

  // ---------- 回落：字宽估算 ----------
  const { canvas, safe, body } = platform
  const innerW = canvas.width - safe.left - safe.right
  const listWidth = innerW - body * 1.2 // 序号列 + 间距
  const headerH = body * 1.16 + body * 0.46 + 66
  const footerH = body * 0.4 + 26
  const stripH = platform.showWeather === false ? 0 : body * 1.6 + 46
  const avail = canvas.height - safe.top - safe.bottom - headerH - footerH
  // 天气条只占封面，内页不扣这部分高度
  const coverLimit = (avail - stripH) * 0.95
  const listLimit = avail * 0.96

  const pages = []
  if (!news.length) return pages

  const est = (entry, scale = 1) => estimateHeight(entry, platform, scale === 1 ? listWidth : innerW, scale)

  // 第一页：头条占掉一部分，其余条目填满剩余
  const lead = news[0]
  let used = est(lead, 1.1) + body * 1.7
  let rows = []
  let i = 1
  for (; i < news.length; i += 1) {
    const h = est(news[i])
    if (rows.length && used + h > coverLimit) break
    rows.push(news[i])
    used += h
  }
  pages.push({ rows, lead, isCover: true })

  const rest = news.slice(i)
  if (rest.length) {
    const pack = (items, target) => {
      const out = []
      let cur = []
      let sum = 0
      for (const entry of items) {
        const h = est(entry)
        if (cur.length && (sum + h > listLimit || sum >= target)) {
          out.push(cur)
          cur = []
          sum = 0
        }
        cur.push(entry)
        sum += h
      }
      if (cur.length) out.push(cur)
      return out
    }

    // 先贪心得到页数，再按总量均分重排，避免出现末页只有一两条
    const greedyPages = pack(rest, Infinity)
    const restH = rest.reduce((sum, entry) => sum + est(entry), 0)
    const balanced = pack(rest, restH / greedyPages.length)

    const chosen = balanced.length <= greedyPages.length ? balanced : greedyPages
    for (const pageRows of chosen) pages.push({ rows: pageRows, lead: null, isCover: false })
  }

  return pages
}
