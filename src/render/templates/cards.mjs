import { esc, dateParts, pageShell, BRIEF_SOURCE } from '../lib.mjs'

const COLORS = {
  weibo: '#E8442A',
  zhihu: '#0B6BCB',
  bili: '#F06292',
  douyin: '#141414',
  default: '#5C5C5C',
}

const CSS = `
.page{width:1080px;height:1440px;background:#FFFFFF;color:#0E0E0E;padding:72px 64px 44px;display:flex;flex-direction:column;
  font-family:"Microsoft YaHei","PingFang SC",sans-serif}
.rule{height:3px;background:#0E0E0E}
.meta{margin-top:18px;display:flex;justify-content:space-between;font-size:20px;color:#6E6E6E;letter-spacing:0.06em}
.hero{margin-top:56px}
.hero .a{font-size:46px;color:#6E6E6E;letter-spacing:0.04em}
.hero .b{margin-top:8px;font-size:148px;line-height:0.92;letter-spacing:-0.055em;font-weight:500}
.hero .c{margin-top:30px;font-size:27px;color:#6E6E6E;letter-spacing:0.04em}
.points{margin-top:56px}
.points .h{font-size:19px;letter-spacing:0.24em;color:#E8442A}
.points .p{display:flex;gap:18px;padding:26px 0;border-bottom:1px solid #E6E4DF}
.points .p:last-child{border-bottom:0;padding-bottom:0}
.points .p i{font-style:normal;font-family:Georgia,serif;font-size:17px;color:#9A9A9A;padding-top:9px;min-width:26px}
.points .p span{font-size:32px;line-height:1.52}
.tip{margin-top:34px;padding:0 0 0;font-size:24px;line-height:1.7;color:#6E6E6E}
.strip{margin-top:auto;border-top:1px solid #0E0E0E;padding-top:18px;display:flex;justify-content:space-between;
  align-items:baseline;font-size:20px;color:#6E6E6E;letter-spacing:0.04em}
.strip b{font-size:27px;color:#0E0E0E;font-weight:400}
.foot{margin-top:14px;font-size:14px;color:#9A9A9A;letter-spacing:0.06em;display:flex;justify-content:space-between}

.sect{display:flex;justify-content:space-between;align-items:baseline;margin-top:46px}
.sect b{font-size:42px;font-weight:500;letter-spacing:-0.02em}
.sect span{font-size:18px;color:#6E6E6E;letter-spacing:0.1em}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:0;margin-top:14px;border-top:2px solid #0E0E0E}
.card{padding:30px 26px 28px 0;border-bottom:1px solid #E6E4DF;display:flex;flex-direction:column;min-height:212px}
.card:nth-child(odd){border-right:1px solid #E6E4DF}
.card:nth-child(even){padding-left:26px}
.card .hd{display:flex;align-items:baseline;justify-content:space-between}
.card .src{display:flex;align-items:center;gap:9px;font-size:18px;color:#4A4A4A;letter-spacing:0.08em}
.card .src i{width:11px;height:11px;display:block}
.card .rk{font-family:Georgia,serif;font-size:52px;line-height:0.9;letter-spacing:-0.03em;color:#D9D6CE}
.card .ti{margin-top:14px;font-size:27px;line-height:1.44;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;
  -webkit-box-orient:vertical}
.card .v{margin-top:12px;padding-top:0;font-family:Consolas,monospace;font-size:16px;color:#9A9A9A}
`

export function cover(digest) {
  const { monthLabel, dayLabel, weekday } = dateParts(digest.meta.date)
  const news = digest.brief?.news ?? []
  const weather = digest.weather

  const body = `<div class="page">
  <div class="rule"></div>
  <div class="meta"><span>${monthLabel} 月 ${dayLabel} 日 · 星期${weekday}</span><span>${esc(digest.meta.lunar || '')}</span></div>
  <div class="hero">
    <div class="a">今天，</div>
    <div class="b">${news.length} 件事</div>
    <div class="c">一分钟读完，聊天不缺料</div>
  </div>
  <div class="points">
    <div class="h">先说四件</div>
    ${news
      .slice(0, 4)
      .map(
        (entry, index) => `<div class="p"><i>${String(index + 1).padStart(2, '0')}</i><span>${esc(entry.text)}</span></div>`,
      )
      .join('')}
  </div>
  ${digest.brief?.tip ? `<div class="tip">${esc(digest.brief.tip)}</div>` : '<div style="margin-top:auto"></div>'}
  <div class="strip">
    <span><b>${esc(weather?.city || '上海')} ${weather?.temperature ?? '--'}°</b>　${esc(weather?.condition || '')}　空气${esc(weather?.quality || '')}</span>
    <span>共 ${news.length} 条 · 3 页</span>
  </div>
  <div class="foot"><span>${esc(BRIEF_SOURCE)}</span><span>每日更新</span></div>
</div>`

  return pageShell({ title: '今天 15 件事 · 封面', css: CSS, body })
}

export function cards(digest) {
  const { monthLabel, dayLabel, weekday } = dateParts(digest.meta.date)
  const pool = []
  for (const list of digest.hot ?? []) {
    for (const item of list.items.slice(0, 2)) {
      pool.push({ ...item, key: list.key, label: list.short || list.label })
    }
  }
  const picked = pool.slice(0, 8)

  const body = `<div class="page">
  <div class="rule"></div>
  <div class="meta"><span>${monthLabel} 月 ${dayLabel} 日 · 星期${weekday}</span><span>热榜</span></div>
  <div class="sect"><b>大家在看</b><span>${picked.length} 条 · 前二</span></div>
  <div class="grid">
    ${picked
      .map(
        (item) => `<article class="card">
      <div class="hd">
        <div class="src"><i style="background:${COLORS[item.key] || COLORS.default}"></i>${esc(item.label)}</div>
        <div class="rk">${String(item.rank).padStart(2, '0')}</div>
      </div>
      <div class="ti">${esc(item.title)}</div>
      <div class="v">${item.hot ? `热度 ${esc(item.hot)}` : '榜单第 ' + item.rank + ' 位'}</div>
    </article>`,
      )
      .join('')}
  </div>
  <div class="foot"><span>${esc(BRIEF_SOURCE)}</span><span>第 2 页</span></div>
</div>`

  return pageShell({ title: '今天 15 件事 · 热榜', css: CSS, body })
}
