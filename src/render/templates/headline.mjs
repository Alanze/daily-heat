import { esc, dateParts, BRIEF_SOURCE } from '../lib.mjs'
import { sheet, sourceNote, pager, KIT_CSS, FONT_STACK } from '../kit.mjs'

const PLATFORM = {
  key: 'd1',
  canvas: { width: 1080, height: 1440 },
  safe: { top: 64, right: 72, bottom: 52, left: 72 },
  body: 36,
}

const CSS = `
.page{width:100%;height:100%;background:#FAF9F4;color:#14130F;
  padding:var(--pad-t) var(--pad-r) var(--pad-b) var(--pad-l);display:flex;flex-direction:column;
  font-family:${FONT_STACK.serif}}
.masthead{display:flex;justify-content:space-between;align-items:flex-start}
.title{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 2.78);line-height:0.94;letter-spacing:-0.05em}
.title em{font-style:normal;color:#B3261E}
.datestamp{text-align:right;font-family:${FONT_STACK.num};padding-top:6px}
.datestamp .big{font-size:calc(var(--body) * 1.67);line-height:1;letter-spacing:-0.02em}
.datestamp .small{margin-top:12px;font-size:calc(var(--body) * 0.53);letter-spacing:0.16em;font-family:${FONT_STACK.sans};color:#4A4740}
.rule-double{height:4px;border-top:2px solid #14130F;border-bottom:1px solid #14130F;margin-top:28px}
.kicker{display:flex;justify-content:space-between;font-size:calc(var(--body) * 0.53);letter-spacing:0.06em;color:#4A4740;
  margin-top:16px;font-family:${FONT_STACK.sans}}
.lead{margin-top:24px;padding-top:20px;border-top:1px solid #C9C4B6}
.lead .tag{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.53);letter-spacing:0.34em;color:#B3261E}
.lead h2{margin-top:14px;font-size:calc(var(--body) * 1.22);line-height:1.46;font-weight:400;letter-spacing:0.005em}
.lead .srcwrap{margin-top:10px}
.cols{display:block;margin-top:26px;border-top:1px solid #C9C4B6;padding-top:6px}
.item{display:flex;gap:16px;padding:20px 0;border-bottom:1px solid #E2DDD0}
.item:first-child{padding-top:0}
.item:last-child{border-bottom:0;padding-bottom:0}
.item .no{font-family:${FONT_STACK.num};font-size:calc(var(--body) * 0.47);color:#B3261E;min-width:28px;padding-top:9px}
.item .txt{flex:1}
.item p{font-size:var(--body);line-height:1.56;line-break:strict}
.item .src{margin-top:8px}
.tip{margin-top:auto;padding:8px 0 18px 22px;border-left:2px solid #DDD7C8;font-family:${FONT_STACK.kai};
  font-size:calc(var(--body) * 0.78);line-height:1.62;color:#4A4740}
  font-size:calc(var(--body) * 0.78);line-height:1.62;color:#4A4740}
.tip b{display:block;font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.47);font-weight:400;
  letter-spacing:0.3em;color:#B3261E;margin-bottom:8px}
.weather{margin-top:18px;border-top:2px solid #14130F;padding-top:14px;display:flex;align-items:baseline;gap:34px;
  font-family:${FONT_STACK.sans}}
.weather .city{font-size:calc(var(--body) * 0.89)}
.weather .temp{font-family:${FONT_STACK.num};font-size:calc(var(--body) * 1.5);line-height:1;letter-spacing:-0.02em}
.weather .deg{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.7);vertical-align:baseline;margin-left:3px}
.weather .meta{font-size:calc(var(--body) * 0.55);color:#4A4740;letter-spacing:0.04em;line-height:1.7}
.weather .aqi{margin-left:auto;text-align:right;font-size:calc(var(--body) * 0.5);color:#4A4740;letter-spacing:0.04em}
.weather .aqi b{display:block;font-family:${FONT_STACK.num};font-size:var(--body);color:#14130F;font-weight:400}
.foot{margin-top:16px;font-size:calc(var(--body) * 0.42);color:#8C8778;letter-spacing:0.05em;
  font-family:${FONT_STACK.sans};display:flex;justify-content:space-between;align-items:flex-end}
.sect{margin-top:26px;border-top:2px solid #14130F;padding-top:14px;display:flex;align-items:baseline;
  justify-content:space-between;font-family:${FONT_STACK.sans}}
.sect b{font-size:calc(var(--body) * 0.94);font-weight:400;letter-spacing:-0.01em}
.sect span{font-size:calc(var(--body) * 0.5);color:#4A4740;letter-spacing:0.1em}
.list{margin-top:14px}
.list .row{display:flex;gap:16px;padding:18px 0;border-bottom:1px solid #E2DDD0}
.list .row:last-child{border-bottom:0}
.list .n{font-family:${FONT_STACK.num};font-size:calc(var(--body) * 0.45);color:#B3261E;min-width:26px;padding-top:8px}
.list .body{flex:1}
.list .t{font-size:var(--body);line-height:1.52;display:block}
.list .src{margin-top:7px}
.hotgrid{columns:2;column-gap:46px;margin-top:10px}
.hotcol{break-inside:avoid;display:inline-block;width:100%;margin-top:24px}
.hotcol .h{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.72);letter-spacing:0.1em;display:flex;
  justify-content:space-between;align-items:baseline;border-top:1px solid #C9C4B6;padding-top:14px}
.hotcol .h span{font-size:calc(var(--body) * 0.42);color:#8C8778;letter-spacing:0.14em}
.hotcol .r{display:flex;gap:10px;padding:11px 0;border-bottom:1px solid #EDE8DC}
.hotcol .r:last-child{border-bottom:0}
.hotcol .r i{font-family:${FONT_STACK.num};font-size:calc(var(--body) * 0.4);color:#B3261E;font-style:normal;
  min-width:20px;padding-top:6px}
.hotcol .r p{font-size:calc(var(--body) * 0.7);line-height:1.5}
.hist{margin-top:auto;border-top:1px solid #C9C4B6;padding-top:18px}
.hist .k{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.45);letter-spacing:0.26em;color:#B3261E}
.hist .r{display:flex;gap:14px;padding:7px 0;font-size:calc(var(--body) * 0.7);line-height:1.7;color:#4A4740}
.hist .r span:first-child{font-family:${FONT_STACK.num};color:#8C8778;min-width:66px}
${KIT_CSS}
`

const pageCss = `${CSS}
.page{padding:var(--pad-t) var(--pad-r) var(--pad-b) var(--pad-l)}
`

function item(entry, index) {
  return `<div class="item"><span class="no">${String(index).padStart(2, '0')}</span>
    <div class="txt"><p>${esc(entry.text)}</p>${sourceNote(entry)}</div></div>`
}

function footer(left, right) {
  return `<footer class="foot"><span>${esc(left)}</span>${right}</footer>`
}

export function cover(digest) {
  const { year, monthLabel, dayLabel, weekday } = dateParts(digest.meta.date)
  const all = digest.brief?.news ?? []
  const lead = all[0]
  const rest = all.slice(1, 3)
  const weather = digest.weather

  const body = `<div class="page">
  <header class="masthead">
    <div class="title">每日<em>热度</em></div>
    <div class="datestamp">
      <div class="big">${monthLabel}.${dayLabel}</div>
      <div class="small">${year} · 星期${weekday}</div>
    </div>
  </header>
  <div class="rule-double"></div>
  <div class="kicker"><span>今日要闻</span><span>${esc(digest.meta.lunar || '')}</span></div>
  <section class="lead">
    <div class="tag">今日头条</div>
    <h2>${esc(lead?.text ?? '')}</h2>
    <div class="srcwrap">${sourceNote(lead)}</div>
  </section>
  <section class="cols">
    ${rest.map((entry, index) => item(entry, index + 2)).join('')}
  </section>
  ${digest.brief?.tip ? `<div class="tip"><b>今日一签</b>${esc(digest.brief.tip)}</div>` : '<div style="margin-top:auto"></div>'}
  <div class="weather">
    <span class="city">${esc(weather?.city || '上海')}</span>
    <span class="temp">${weather?.temperature ?? '--'}<span class="deg">°</span></span>
    <span class="meta">${esc(weather?.condition || '')}　${esc(weather?.wind || '')}<br>日出 ${esc(weather?.sunrise || '')}　日落 ${esc(weather?.sunset || '')}</span>
    <span class="aqi"><b>${weather?.aqi ?? '--'}</b>空气质量 ${esc(weather?.quality || '')}</span>
  </div>
  ${footer(BRIEF_SOURCE, pager(1, 3))}
</div>`

  return sheet({ platform: PLATFORM, css: pageCss, body, title: '每日热度 · 头版' })
}

export function news(digest, options = {}) {
  const { monthLabel, dayLabel, weekday } = dateParts(digest.meta.date)
  const all = digest.brief?.news ?? []
  const start = options.start ?? 3
  const count = options.count ?? 5
  const rows = all.slice(start, start + count)
  const updated = new Date(digest.meta.generatedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })

  const body = `<div class="page">
  <header class="masthead">
    <div class="title" style="font-size:calc(var(--body) * 1.78)">今<span style="color:#B3261E">日</span>续报</div>
    <div class="datestamp"><div class="big" style="font-size:calc(var(--body) * 1.11)">${monthLabel}.${dayLabel}</div>
      <div class="small">星期${weekday} · 早报</div></div>
  </header>
  <div class="rule-double"></div>
  <div class="sect"><b>第 ${start + 1} — ${start + rows.length} 条</b><span>每条末行为来源</span></div>
  <div class="list">
    ${rows
      .map(
        (entry, index) => `<div class="row"><span class="n">${String(start + index + 1).padStart(2, '0')}</span>
      <div class="body"><span class="t">${esc(entry.text)}</span>${sourceNote(entry)}</div></div>`,
      )
      .join('')}
  </div>
  ${digest.history?.items?.length ? `<div class="hist">
    <div class="k">历史上的今天</div>
    <div style="margin-top:10px">${digest.history.items
      .slice(0, 3)
      .map((entry) => `<div class="r"><span>${esc(entry.year)}</span><span>${esc(entry.title)}</span></div>`)
      .join('')}</div>
  </div>` : ''}
  ${footer(`抓取于 ${updated}`, pager(2, 4))}
</div>`

  return sheet({ platform: PLATFORM, css: pageCss, body, title: '每日热度 · 内页' })
}

export function hot(digest) {
  const { monthLabel, dayLabel, weekday } = dateParts(digest.meta.date)
  const hot = digest.hot ?? []

  const body = `<div class="page">
  <header class="masthead">
    <div class="title" style="font-size:calc(var(--body) * 1.78)">全<span style="color:#B3261E">网</span>热榜</div>
    <div class="datestamp"><div class="big" style="font-size:calc(var(--body) * 1.11)">${monthLabel}.${dayLabel}</div>
      <div class="small">星期${weekday} · 热榜</div></div>
  </header>
  <div class="rule-double"></div>
  <div class="hotgrid">
    ${hot
      .slice(0, 4)
      .map(
        (list) => `<div class="hotcol">
      <div class="h">${esc(list.label)}<span>TOP ${Math.min(5, list.items.length)}</span></div>
      ${list.items
        .slice(0, 5)
        .map((entry) => `<div class="r"><i>${entry.rank}</i><p>${esc(entry.title)}</p></div>`)
        .join('')}
    </div>`,
      )
      .join('')}
  </div>
  ${footer(`热榜 ${hot.length} 源 · 各取前五`, pager(3, 3))}
</div>`

  return sheet({ platform: PLATFORM, css: pageCss, body, title: '每日热度 · 热榜' })
}
