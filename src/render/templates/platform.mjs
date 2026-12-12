import { esc, dateParts } from '../lib.mjs'
import { PLATFORMS, paginateByHeight } from '../../lib/platforms.mjs'
import { sheet, KIT_CSS, FONT_STACK } from '../kit.mjs'

/**
 * 四个平台共用一套内容模型，差异化来自：
 *   画布比例（产品硬约束）→ 安全区（UI 遮挡）→ 正文基准 → 每页条数 → 装饰密度
 *
 * 每条新闻是三级结构：标题（黑体，立得住）→ 导语（宋体，来自原文，只删不改）→ 来源与时间（灰）。
 * 中文报纸的传统搭配就是黑体标题配宋体正文，这里沿用它，不用同字重硬撑层级。
 */

const BASE_CSS = `
.page{width:100%;height:100%;display:flex;flex-direction:column;color:#14130F;background:var(--paper);
  padding:var(--pad-t) var(--pad-r) var(--pad-b) var(--pad-l);font-family:${FONT_STACK.serif}}
.head{display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
.brand{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 1.22);letter-spacing:-0.01em;line-height:1;font-weight:500}
.brand em{font-style:normal;color:var(--accent)}
.stamp{text-align:right;font-family:${FONT_STACK.num}}
.stamp .d{font-size:calc(var(--body) * 1.44);line-height:1;letter-spacing:-0.02em}
.stamp .w{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.42);letter-spacing:0.14em;color:#5B574C;margin-top:7px}
.rule{height:4px;border-top:2px solid #14130F;border-bottom:1px solid #14130F;margin-top:calc(var(--body) * 0.6)}
.meta{display:flex;justify-content:space-between;align-items:baseline;margin-top:calc(var(--body) * 0.38);
  font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.44);letter-spacing:0.08em;color:#5B574C}
.label{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.48);letter-spacing:0.3em;color:var(--accent);
  margin-top:calc(var(--body) * 0.66)}
.lead{margin-top:calc(var(--body) * 0.34);font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 1.14);
  line-height:1.42;font-weight:500;letter-spacing:0.004em}
.lead-det{margin-top:calc(var(--body) * 0.22);font-size:calc(var(--body) * 0.82);line-height:1.6;color:#4A4740}
.items{flex:1;display:flex;flex-direction:column;justify-content:flex-start;margin-top:calc(var(--body) * 0.72);
  border-top:1px solid var(--hair);padding-top:calc(var(--body) * 0.1)}
.item{display:flex;gap:calc(var(--body) * 0.4);padding:calc(var(--body) * 0.36) 0;border-bottom:1px solid var(--hair)}
.item:last-child{border-bottom:0}
.item .no{font-family:${FONT_STACK.num};font-size:calc(var(--body) * 0.46);color:var(--accent);
  min-width:calc(var(--body) * 0.72);padding-top:calc(var(--body) * 0.1);letter-spacing:0.02em}
.item .txt{flex:1}
.item .ttl{font-family:${FONT_STACK.sans};font-size:var(--body);line-height:1.44;font-weight:500;line-break:strict}
.item .det{margin-top:calc(var(--body) * 0.2);font-size:calc(var(--body) * 0.78);line-height:1.64;
  color:#4A4740;line-break:strict}
.item .src{display:block;margin-top:calc(var(--body) * 0.22);font-family:${FONT_STACK.sans};
  font-size:calc(var(--body) * 0.5);color:#7A7568;letter-spacing:0.03em;line-height:1.4}
.bar{margin-top:auto;padding-top:calc(var(--body) * 0.3);border-top:2px solid #14130F;padding-top:calc(var(--body) * 0.3);
  display:flex;align-items:baseline;gap:calc(var(--body) * 0.6);font-family:${FONT_STACK.sans};
  font-size:calc(var(--body) * 0.44);color:#5B574C;letter-spacing:0.04em}
.bar b{font-family:${FONT_STACK.num};font-size:calc(var(--body) * 0.62);color:#14130F;font-weight:400;
  letter-spacing:0;margin-right:calc(var(--body) * 0.14)}
.bar .right{margin-left:auto;text-align:right;color:#8B8577}
.foot{margin-top:calc(var(--body) * 0.38);display:flex;justify-content:space-between;align-items:baseline;
  font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.38);color:#8B8577;letter-spacing:0.04em}
${KIT_CSS}
`

const THEME = {
  wechat: { paper: '#FAF9F4', accent: '#B3261E', hair: '#C9C4B6' },
  xhs: { paper: '#FFFFFF', accent: '#C2185B', hair: '#E4DDE0' },
  douyin: { paper: '#FCFCFA', accent: '#14130F', hair: '#D8D6CF' },
  qq: { paper: '#FFFFFF', accent: '#0768A8', hair: '#DCE2EE' },
}

/** 平台专属微调：只改真正需要改的地方，不做换皮 */
const TWEAK = {
  xhs: `
.brand{letter-spacing:0.02em}
.item .no{display:inline-flex;align-items:center;justify-content:center;
  min-width:calc(var(--body) * 0.86);height:calc(var(--body) * 0.86);background:var(--accent);color:#fff;
  font-size:calc(var(--body) * 0.4);border-radius:calc(var(--body) * 0.14);padding-top:0;line-height:1;
  margin-top:calc(var(--body) * 0.14)}
.item{gap:calc(var(--body) * 0.46)}
.label{letter-spacing:0.2em}
`,
  douyin: `
.brand{font-size:calc(var(--body) * 1.3)}
.item .no{color:#14130F;opacity:0.4;font-size:calc(var(--body) * 0.5)}
.item .det{color:#3A3730}
`,
  qq: `
.head{align-items:center}
.item .det,.lead-det{display:none}
.brand{font-size:calc(var(--body) * 1.4)}
.label{margin-top:calc(var(--body) * 0.44)}
.item{padding:calc(var(--body) * 0.3) 0}
.item .det{font-size:calc(var(--body) * 0.74);line-height:1.56}
`,
  wechat: `
.lead{font-size:calc(var(--body) * 1.1)}
`,
}

/** 供测量与渲染共用的一份样式 */
export function platformCss(key) {
  const theme = THEME[key]
  return `${BASE_CSS}
:root{--paper:${theme.paper};--accent:${theme.accent};--hair:${theme.hair}}
.page{padding:var(--pad-t) var(--pad-r) var(--pad-b) var(--pad-l)}
${TWEAK[key] || ''}`
}

/** 页头：品牌 + 日期 + 双线 + 一行元信息 */
export function platformHead({ brand, dateLabel, weekday, metaRight }) {
  return `<div class="head">
    <div class="brand">${brand}</div>
    <div class="stamp"><div class="d">${dateLabel}</div><div class="w">${weekday}</div></div>
  </div>
  <div class="rule"></div>
  <div class="meta"><span>今日要闻</span><span>${metaRight}</span></div>`
}

/**
 * 信源条：替代原来的天气条。
 * 读者更关心「这几条是谁发的、什么时候更新的」，而不是气温。
 */
export function sourceBar(digest) {
  const news = digest.brief?.news ?? []
  const media = [...new Set(news.map((item) => item.source))]
  return `<div class="bar">
    <span><b>${news.length}</b>条</span>
    <span><b>${media.length}</b>家媒体</span>
    <span class="right">更新于 ${esc(digest.meta.updatedLabel || '')}</span>
  </div>`
}

export function footer(total, index, { truncatedTo = 0, shown = 0 } = {}) {
  const left = truncatedTo
    ? `本页 ${shown} 条 · 全部 ${truncatedTo} 条见网页版`
    : '标题与导语来自各媒体 RSS'
  return `<footer class="foot">
    <span>${left}</span>
    ${total > 1 ? `<span>第 ${index} 页 / 共 ${total} 页</span>` : '<span></span>'}
  </footer>`
}

/** 条目：标题 → 导语 → 来源与时间 */
export function itemMarkup(entry, index) {
  const meta = [entry.source, entry.channel, entry.timeLabel].filter(Boolean).join(' · ')
  return `<div class="item"><span class="no">${String(index).padStart(2, '0')}</span>
    <div class="txt">
      <p class="ttl">${esc(entry.text)}</p>
      ${entry.detail ? `<p class="det">${esc(entry.detail)}</p>` : ''}
      ${meta ? `<span class="src">${esc(meta)}</span>` : ''}
    </div></div>`
}

/**
 * 整册分页：按测得的真实高度切页，第 1 页第一条作头条，其余页为列表。
 * 全部新闻都上版，不存在"其余 N 条未展示"。
 * @param {object} digest
 * @param {object} metrics measure 出来的真实高度，缺省时回落到估算
 * @returns {{html:string,name:string}[]}
 */
export function renderPlatform(key, digest, metrics = null) {
  const platform = PLATFORMS[key]
  const css = platformCss(key)

  const news = digest.brief?.news ?? []
  const { monthLabel, dayLabel, weekday } = dateParts(digest.meta.date)
  const dateLabel = `${monthLabel}.${dayLabel}`
  const allPages = paginateByHeight(news, platform, metrics)
  // 每个平台有自己的页数上限：群里/信息流里没人翻十页，超出就只发前几页
  const limitPages = platform.maxPages || allPages.length
  const pagesData = allPages.slice(0, limitPages)
  const truncateNote = allPages.length > limitPages ? news.length : 0
  const total = pagesData.length
  const pages = []
  let consumed = 0

  pagesData.forEach((pageData, pageIndex) => {
    const { rows, lead, isCover } = pageData
    const firstNo = consumed + 1
    consumed += rows.length + (lead ? 1 : 0)

    const body = `<div class="page">
  ${platformHead({
    brand: '每日<em>热度</em>',
    dateLabel,
    weekday,
    metaRight: isCover ? `${esc(digest.meta.weekday || '')} · ${esc(digest.meta.updatedLabel || '')}` : `${firstNo} — ${consumed} 条`,
  })}
  ${
    lead
      ? `<div class="label">今日头条</div>
  <h2 class="lead">${esc(lead.text)}</h2>
  ${lead.detail ? `<p class="lead-det">${esc(lead.detail)}</p>` : ''}
  <span class="src" style="margin-top:calc(var(--body) * 0.2)">${esc(
    [lead.source, lead.channel, lead.timeLabel].filter(Boolean).join(' · '),
  )}</span>`
      : ''
  }
  <div class="items" style="${lead ? '' : 'margin-top:calc(var(--body) * 0.44);border-top:0;'}">
    ${rows.map((entry, i) => itemMarkup(entry, firstNo + (lead ? 1 : 0) + i)).join('')}
  </div>
  ${isCover ? sourceBar(digest) : ''}
  ${footer(total, pageIndex + 1, {
    truncatedTo: pageIndex === pagesData.length - 1 ? truncateNote : 0,
    shown: consumed,
  })}
</div>`

    pages.push({
      name: isCover ? 'cover' : `p${pageIndex + 1}`,
      html: sheet({ platform, css, body, title: `${platform.label} · 第 ${pageIndex + 1} 页` }),
    })
  })

  return pages
}
