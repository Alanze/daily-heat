import { esc, dateParts, pageShell, normalizeHot, BRIEF_SOURCE } from '../lib.mjs'

const CSS = `
.page{width:1080px;height:1440px;background:#0A0C0E;color:#EDEBE6;padding:56px 64px 44px;display:flex;flex-direction:column;
  font-family:"Microsoft YaHei","PingFang SC",sans-serif}
.num{font-family:Consolas,"SF Mono",monospace;font-variant-numeric:tabular-nums}
.top{display:flex;justify-content:space-between;align-items:flex-start}
.brand{font-size:40px;letter-spacing:0.02em}
.brand i{font-style:normal;color:#FFC24A}
.sub{margin-top:12px;font-size:19px;color:#7A8085;letter-spacing:0.08em}
.temp{text-align:right}
.temp .v{font-size:92px;line-height:0.86;letter-spacing:-0.04em;color:#EDEBE6}
.temp .v span{font-size:56px;color:#FFC24A;margin-left:4px}
.temp .c{margin-top:14px;font-size:20px;color:#7A8085;letter-spacing:0.06em}
.hr{height:1px;background:#22262B;margin:30px 0 0}
.lead{margin-top:30px}
.k{font-size:17px;color:#FFC24A;letter-spacing:0.2em}
.lead p{margin-top:16px;font-size:40px;line-height:1.5;font-weight:400}
.stats{display:flex;gap:0;margin-top:36px;border-top:1px solid #22262B}
.stat{flex:1;padding:22px 0 0;border-right:1px solid #22262B}
.stat:last-child{border-right:0;padding-left:0}
.stat:not(:first-child){padding-left:26px}
.stat .n{font-size:46px;line-height:1;letter-spacing:-0.02em}
.stat .n small{font-size:20px;color:#7A8085;margin-left:6px;letter-spacing:0}
.stat .l{margin-top:12px;font-size:17px;color:#7A8085;letter-spacing:0.12em}
.stat .n em{font-style:normal;color:#FFC24A}
.bars{margin-top:34px}
.bars .head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid #22262B;padding-bottom:12px}
.bars .head b{font-size:26px;font-weight:400;letter-spacing:0.04em}
.bars .head span{font-size:17px;color:#7A8085;letter-spacing:0.1em}
.bar{display:flex;align-items:center;gap:18px;padding:13px 0}
.bar .r{width:26px;font-size:16px;color:#5E646A;flex:none}
.bar .t{flex:1;min-width:0}
.bar .t p{font-size:26px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bar .track{margin-top:8px;height:6px;background:#1A1E22}
.bar .track i{display:block;height:6px;background:#FFC24A}
.bar .v{width:76px;text-align:right;font-size:16px;color:#7A8085;flex:none}
.prog{margin-top:28px;border-top:1px solid #22262B;padding-top:22px}
.prog .row{display:flex;justify-content:space-between;font-size:17px;color:#7A8085;letter-spacing:0.1em}
.prog .track{margin-top:12px;height:10px;background:#1A1E22}
.prog .track i{display:block;height:10px;background:#3A4048}
.prog .track i.hot{background:#FFC24A}
.quote{margin-top:26px;font-size:22px;line-height:1.7;color:#8E949A;padding-top:24px}
.foot{margin-top:auto;padding-top:18px;font-size:14px;color:#4E5459;letter-spacing:0.08em;display:flex;justify-content:space-between}
`

function bars(list) {
  const items = normalizeHot(list.items).slice(0, 5)
  return items
    .map(
      (entry) => `<div class="bar">
      <div class="r num">${String(entry.rank).padStart(2, '0')}</div>
      <div class="t"><p>${esc(entry.title)}</p><div class="track"><i style="width:${Math.round(entry.ratio * 100)}%"></i></div></div>
      <div class="v num">${esc(entry.hot)}</div>
    </div>`,
    )
    .join('')
}

export function cover(digest) {
  const { monthLabel, dayLabel, weekday } = dateParts(digest.meta.date)
  const news = digest.brief?.news ?? []
  const weather = digest.weather
  const week = digest.moyu?.week
  const weibo = digest.hot?.find((list) => list.key === 'weibo')

  const body = `<div class="page">
  <div class="top">
    <div>
      <div class="brand">今日<i>简报</i></div>
      <div class="sub">${monthLabel} 月 ${dayLabel} 日 · 星期${weekday} · ${esc(digest.meta.lunar || '')}</div>
    </div>
    <div class="temp">
      <div class="v num">${weather?.temperature ?? '--'}<span>°</span></div>
      <div class="c">${esc(weather?.city || '上海')} · ${esc(weather?.condition || '')}</div>
    </div>
  </div>
  <div class="hr"></div>
  <div class="lead">
    <div class="k">头条</div>
    <p>${esc(news[0]?.text || '')}</p>
  </div>
  <div class="stats">
    <div class="stat"><div class="n num">${weather?.aqi ?? '--'}<small>${esc(weather?.quality || '')}</small></div><div class="l">空气质量</div></div>
    <div class="stat"><div class="n num">${weather?.humidity ?? '--'}<small>%</small></div><div class="l">相对湿度</div></div>
    <div class="stat"><div class="n num">${esc(weather?.sunrise || '--')}</div><div class="l">日出 / 日落 ${esc(weather?.sunset || '')}</div></div>
  </div>
  <div class="bars">
    <div class="head"><b>${esc(weibo?.label || '微博')}热榜</b><span>按热度排序 · 条长为相对值</span></div>
    ${weibo ? bars(weibo) : ''}
  </div>
  <div class="prog">
    <div class="row"><span>本周进度</span><span class="num">${week?.passed ?? '-'} / ${week?.total ?? '-'} 天</span></div>
    <div class="track"><i class="hot" style="width:${week?.percentage ?? 0}%"></i></div>
  </div>
  <div class="quote" style="margin-top:auto">${esc(digest.moyu?.quote || '')}</div>
  <div class="foot"><span>${esc(BRIEF_SOURCE)}</span><span class="num">早报 ${news.length} 条</span></div>
</div>`

  return pageShell({ title: '今日简报 · 数据首页', css: CSS, body })
}

export function hot(digest) {
  const { monthLabel, dayLabel, weekday } = dateParts(digest.meta.date)
  const lists = (digest.hot ?? []).slice(0, 4)
  const year = digest.moyu?.year

  const body = `<div class="page">
  <div class="top">
    <div>
      <div class="brand">全网<i>热榜</i></div>
      <div class="sub">${monthLabel} 月 ${dayLabel} 日 · 星期${weekday}</div>
    </div>
    <div class="temp">
      <div class="v num" style="font-size:64px">${lists.length}</div>
      <div class="c">个平台</div>
    </div>
  </div>
  <div class="hr"></div>
  <div class="bars" style="display:grid;grid-template-columns:1fr 1fr;gap:0 44px;align-content:start;margin-top:8px">
    ${lists
      .map(
        (list) => `<div style="margin-top:26px">
      <div class="head"><b>${esc(list.label)}</b><span class="num">${list.items.length}</span></div>
      ${bars(list)}
    </div>`,
      )
      .join('')}
  </div>
  <div class="prog">
    <div class="row"><span>今年已过</span><span class="num">${year?.passed ?? '-'} / ${year?.total ?? '-'} 天</span></div>
    <div class="track"><i style="width:${year?.percentage ?? 0}%"></i></div>
  </div>
  <div class="foot"><span>${esc(BRIEF_SOURCE)}</span><span>第 2 页</span></div>
</div>`

  return pageShell({ title: '今日简报 · 热榜', css: CSS, body })
}
