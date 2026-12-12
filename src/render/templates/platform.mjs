import { esc, dateParts } from '../lib.mjs'
import { PLATFORMS, paginateByHeight } from '../../lib/platforms.mjs'
import { sheet, sourceNote, pager, KIT_CSS, FONT_STACK } from '../kit.mjs'

/**
 * 四个平台共用一套内容模型，差异化来自：
 *   画布比例（产品硬约束）→ 安全区（UI 遮挡）→ 正文基准 → 每页条数 → 装饰密度
 * 条目用 space-between 分配纵向空间，页尾不会留死白。
 */

const BASE_CSS = `
.page{width:100%;height:100%;display:flex;flex-direction:column;color:#14130F;background:var(--paper);
  padding:var(--pad-t) var(--pad-r) var(--pad-b) var(--pad-l);font-family:${FONT_STACK.serif}}
.head{display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
.brand{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 1.16);letter-spacing:-0.02em;line-height:1}
.brand em{font-style:normal;color:var(--accent)}
.stamp{text-align:right;font-family:${FONT_STACK.num}}
.stamp .d{font-size:calc(var(--body) * 1.5);line-height:1;letter-spacing:-0.02em}
.stamp .w{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.44);letter-spacing:0.14em;color:#5B574C;margin-top:8px}
.rule{height:4px;border-top:2px solid #14130F;border-bottom:1px solid #14130F;margin-top:calc(var(--body) * 0.62)}
.meta{display:flex;justify-content:space-between;align-items:baseline;margin-top:calc(var(--body) * 0.4);
  font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.46);letter-spacing:0.1em;color:#5B574C}
.label{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.5);letter-spacing:0.32em;color:var(--accent);
  margin-top:calc(var(--body) * 0.7)}
.lead{margin-top:calc(var(--body) * 0.36);font-size:calc(var(--body) * 1.2);line-height:1.45;font-weight:400;
  letter-spacing:0.004em}
.items{flex:1;display:flex;flex-direction:column;justify-content:flex-start;margin-top:calc(var(--body) * 0.8);
  border-top:1px solid var(--hair);padding-top:calc(var(--body) * 0.2)}
.item{display:flex;gap:calc(var(--body) * 0.42);padding:calc(var(--body) * 0.34) 0}
.item .no{font-family:${FONT_STACK.num};font-size:calc(var(--body) * 0.48);color:var(--accent);
  min-width:calc(var(--body) * 0.78);padding-top:calc(var(--body) * 0.2);letter-spacing:0.02em}
.item .txt{flex:1}
.item p{font-size:var(--body);line-height:1.55;line-break:strict}
.item .src{margin-top:calc(var(--body) * 0.16)}
.strip{margin-top:calc(var(--body) * 0.6);border-top:2px solid #14130F;padding-top:calc(var(--body) * 0.34);
  display:flex;align-items:baseline;gap:calc(var(--body) * 0.7);font-family:${FONT_STACK.sans}}
.strip .city{font-size:calc(var(--body) * 0.72)}
.strip .temp{font-family:${FONT_STACK.num};font-size:calc(var(--body) * 1.24);line-height:1}
.strip .deg{font-family:${FONT_STACK.sans};font-size:0.42em;vertical-align:super;line-height:0;margin-left:2px}
.strip .cond{font-size:calc(var(--body) * 0.46);color:#5B574C;letter-spacing:0.03em;line-height:1.6}
.strip .aqi{margin-left:auto;text-align:right;font-size:calc(var(--body) * 0.42);color:#5B574C;letter-spacing:0.03em}
.strip .aqi b{display:block;font-family:${FONT_STACK.num};font-size:calc(var(--body) * 0.82);color:#14130F;font-weight:400}
.foot{margin-top:calc(var(--body) * 0.46);display:flex;justify-content:space-between;align-items:flex-end;
  font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.4);color:#8B8577;letter-spacing:0.04em}
.foot .spec{opacity:0.8}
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
  min-width:calc(var(--body) * 0.92);height:calc(var(--body) * 0.92);background:var(--accent);color:#fff;
  font-size:calc(var(--body) * 0.42);border-radius:calc(var(--body) * 0.16);padding-top:0;line-height:1;
  margin-top:calc(var(--body) * 0.2)}
.item{gap:calc(var(--body) * 0.5)}
.label{letter-spacing:0.22em}
`,
  douyin: `
.brand{font-size:calc(var(--body) * 1.34)}
.item p{line-height:1.5}
.item .no{color:#14130F;opacity:0.42;font-size:calc(var(--body) * 0.52)}
.lead{font-size:calc(var(--body) * 1.18)}
`,
  qq: `
.head{align-items:center}
.brand{font-size:calc(var(--body) * 1.5)}
.lead{font-size:calc(var(--body) * 1.1);line-height:1.38}
.item p{line-height:1.46}
.label{margin-top:calc(var(--body) * 0.5)}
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

export function strip(weather) {
  if (!weather) return ''
  return `<div class="strip">
    <span class="city">${esc(weather.city || '')}</span>
    <span class="temp">${weather.temperature ?? '--'}<sup class="deg">°</sup></span>
    <span class="cond">${esc(weather.condition || '')}<br>${esc(weather.wind || '')}</span>
    <span class="aqi"><b>${weather.aqi ?? '--'}</b>空气 ${esc(weather.quality || '')}</span>
  </div>`
}

export function footer(platform, total, index) {
  return `<footer class="foot">
    <span>数据来源 · 60s 开放 API</span>
    <span>第 ${index} 页 / 共 ${total} 页</span>
  </footer>`
}

export function itemMarkup(entry, index) {
  return `<div class="item"><span class="no">${String(index).padStart(2, '0')}</span>
    <div class="txt"><p>${esc(entry.text)}</p>${sourceNote(entry)}</div></div>`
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
  const pagesData = paginateByHeight(news, platform, metrics)
  const total = pagesData.length
  const pages = []
  let consumed = 0

  pagesData.forEach((pageData, pageIndex) => {
    const { rows, lead, isCover } = pageData
    const firstNo = consumed + 1
    consumed += rows.length + (lead ? 1 : 0)
    const lastNo = consumed

    const body = `<div class="page">
  ${platformHead({
    brand: '每日<em>热度</em>',
    dateLabel,
    weekday,
    metaRight: isCover ? esc(digest.meta.lunar || '') : `第 ${firstNo} — ${lastNo} 条`,
  })}
  ${
    lead
      ? `<div class="label">今日头条</div>
  <h2 class="lead">${esc(lead.text)}</h2>
  <div style="margin-top:calc(var(--body) * 0.18)">${sourceNote(lead)}</div>`
      : ''
  }
  <div class="items" style="${lead ? '' : 'margin-top:calc(var(--body) * 0.5);border-top:0;'}${rows.length >= 4 ? 'justify-content:space-between;' : ''}">
    ${rows.map((entry, i) => itemMarkup(entry, firstNo + (lead ? 1 : 0) + i)).join('')}
  </div>
  ${isCover && platform.showWeather !== false ? strip(digest.weather) : ''}
  ${footer(platform, total, pageIndex + 1)}
</div>`

    pages.push({
      name: isCover ? 'cover' : `p${pageIndex + 1}`,
      html: sheet({ platform, css, body, title: `${platform.label} · 第 ${pageIndex + 1} 页` }),
    })
  })

  return pages
}
