import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { rootDir } from './lib/http.mjs'
import { PLATFORMS } from './lib/platforms.mjs'
import { esc, dateParts } from './render/lib.mjs'

/**
 * 生成一个可直接打开的预览页：四平台并排、按真实比例缩略、点开看原图。
 * 纯静态，不依赖服务端，双击 index.html 就能看。
 */

const ROOT = rootDir()

async function pagesOf(key) {
  const dir = path.join(ROOT, 'platform-demos', key)
  try {
    const files = (await readdir(dir)).filter((f) => f.endsWith('.html'))
    return files.sort().map((f) => f.replace('.html', ''))
  } catch {
    return []
  }
}

const CSS = `
*{margin:0;padding:0;box-sizing:border-box}
:root{
  --ink:#14130F; --muted:#6E695C; --faint:#9B9585; --line:#E2DDD0;
  --paper:#FAF9F4; --card:#FFFFFF; --accent:#B3261E;
}
html{-webkit-text-size-adjust:100%}
body{background:var(--paper);color:var(--ink);
  font-family:"SimHei","Microsoft YaHei","Noto Sans CJK SC",sans-serif;
  -webkit-font-smoothing:antialiased}
.wrap{max-width:1420px;margin:0 auto;padding:0 40px 80px}

.top{border-bottom:2px solid var(--ink);padding:34px 0 18px;display:flex;justify-content:space-between;
  align-items:flex-end;gap:24px;flex-wrap:wrap}
.brand{font-size:38px;letter-spacing:-0.03em;line-height:1}
.brand em{font-style:normal;color:var(--accent)}
.sub{margin-top:10px;font-size:13px;color:var(--muted);letter-spacing:0.12em}
.stamp{text-align:right;font-family:Georgia,serif}
.stamp .d{font-size:32px;line-height:1}
.stamp .w{margin-top:6px;font-family:"SimHei",sans-serif;font-size:12px;color:var(--muted);letter-spacing:0.16em}

.bar{display:flex;gap:0;border-bottom:1px solid var(--line);margin-top:26px}
.tab{appearance:none;background:none;border:0;border-bottom:2px solid transparent;padding:14px 22px 12px;
  font:inherit;font-size:15px;color:var(--muted);cursor:pointer;letter-spacing:0.04em;position:relative;top:1px}
.tab:hover{color:var(--ink)}
.tab[aria-selected="true"]{color:var(--ink);border-bottom-color:var(--ink)}
.tab span{display:block;font-size:11px;color:var(--faint);letter-spacing:0.1em;margin-top:4px}

.panel{display:none;padding-top:34px}
.panel[data-active="true"]{display:grid;grid-template-columns:268px 1fr;gap:44px;align-items:start}

.spec{position:sticky;top:24px}
.spec h3{font-size:19px;letter-spacing:0.01em;line-height:1.3}
.spec .sub2{margin-top:6px;font-size:12px;color:var(--faint);letter-spacing:0.06em}
.spec .ratio{margin-top:16px;font-family:Georgia,serif;font-size:40px;line-height:1;letter-spacing:-0.02em}
.spec .cap{margin-top:4px;font-size:12px;color:var(--faint);letter-spacing:0.08em}
.spec dl{margin-top:24px;border-top:1px solid var(--line)}
.spec dt{font-size:11px;color:var(--faint);letter-spacing:0.16em;margin-top:16px}
.spec dd{font-size:14px;margin-top:5px;line-height:1.6}
.spec .note{margin-top:24px;padding-top:14px;border-top:1px solid var(--line);font-size:12px;
  line-height:1.75;color:var(--muted)}

.strip{display:flex;gap:28px;overflow-x:auto;padding-bottom:10px;align-items:flex-start}
.shot{flex:0 0 auto;background:none;border:0;padding:0;cursor:zoom-in;text-align:left;font:inherit}
.shot img{display:block;width:100%;border:1px solid var(--line);background:#fff;
  box-shadow:0 1px 2px rgba(20,19,15,0.04);transition:box-shadow .18s ease, transform .18s ease}
.shot:hover img{box-shadow:0 6px 22px rgba(20,19,15,0.10);transform:translateY(-2px)}
.shot figcaption{margin-top:10px;font-size:12px;color:var(--muted);letter-spacing:0.06em;
  display:flex;justify-content:space-between;gap:10px}
.shot figcaption b{font-weight:400;color:var(--ink)}
.shot figcaption i{font-style:normal;color:var(--faint);font-family:Georgia,serif}

.foot{margin-top:52px;padding-top:18px;border-top:1px solid var(--line);display:flex;justify-content:space-between;
  gap:20px;flex-wrap:wrap;font-size:12px;color:var(--faint);line-height:1.7}

.lightbox{position:fixed;inset:0;background:rgba(20,19,15,0.88);display:none;z-index:50;
  padding:32px;overflow:auto;cursor:zoom-out}
.lightbox[data-open="true"]{display:flex;align-items:flex-start;justify-content:center}
.lightbox img{max-width:100%;height:auto;box-shadow:0 20px 60px rgba(0,0,0,0.4)}

@media (max-width:900px){
  .wrap{padding:0 20px 60px}
  .panel[data-active="true"]{grid-template-columns:1fr}
  .spec{position:static}
  .brand{font-size:28px}
  .strip{gap:18px}
  .shot{width:74vw}
}
`

function shotCard(key, page, width, height) {
  const label = page === 'cover' ? '封面' : `第 ${Number(page.replace('p', ''))} 页`
  return `<button class="shot" data-open="${key}-${page}" style="width:${width}px">
    <img src="platform-demos/shots/${key}-${page}.png" alt="${esc(key)} ${esc(label)}" loading="lazy">
    <figcaption><b>${esc(label)}</b><i>${width}×${height}</i></figcaption>
  </button>`
}

function panel(key, platform, pages, digest) {
  const news = digest.brief?.news?.length ?? 0
  const cardW = key === 'douyin' ? 270 : key === 'qq' ? 340 : 310
  return `<section class="panel" data-panel="${key}">
    <aside class="spec">
      <h3>${esc(platform.label)}</h3>
      <div class="sub2">${esc(platform.sub)}</div>
      <div class="ratio">${esc(platform.ratioNote)}</div>
      <div class="cap">${platform.canvas.width} × ${platform.canvas.height} px</div>
      <dl>
        <dt>共 ${pages.length} 页</dt>
        <dd>${news} 条全部上版，按实测高度动态分页</dd>
        <dt>正文</dt>
        <dd>${platform.body}px / 行高 1.55</dd>
        <dt>安全区</dt>
        <dd>上 ${platform.safe.top} · 下 ${platform.safe.bottom}<br>左 ${platform.safe.left} · 右 ${platform.safe.right}</dd>
        <dt>来源标注</dt>
        <dd>每条末尾小字，取自原文署名；无署名时标数据链路</dd>
      </dl>
      <div class="note">${esc(platform.copy)}</div>
    </aside>
    <div class="strip">${pages.map((p) => shotCard(key, p, cardW, platform.canvas.height)).join('')}</div>
  </section>`
}

export async function buildWeb(digest) {
  const { year, monthLabel, dayLabel, weekday } = dateParts(digest.meta.date)
  const keys = Object.keys(PLATFORMS)
  const pageMap = {}
  for (const key of keys) pageMap[key] = await pagesOf(key)

  const totalPages = keys.reduce((sum, key) => sum + pageMap[key].length, 0)
  const news = digest.brief?.news?.length ?? 0

  const tabs = keys
    .map(
      (key, i) =>
        `<button class="tab" role="tab" data-tab="${key}" aria-selected="${i === 0}">${esc(PLATFORMS[key].label)}
      <span>${PLATFORMS[key].ratioNote} · ${pageMap[key].length} 页</span></button>`,
    )
    .join('')

  const panels = keys
    .map((key, i) => (i === 0 ? panel(key, PLATFORMS[key], pageMap[key], digest).replace('class="panel"', 'class="panel" data-active="true"') : panel(key, PLATFORMS[key], pageMap[key], digest)))
    .join('')

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>每日热度 · 分发出图预览</title>
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <div>
      <div class="brand">每日<em>热度</em> · 分发出图</div>
      <div class="sub">一套内容 · 四个平台规格 · ${news} 条要闻 · ${totalPages} 张图</div>
    </div>
    <div class="stamp">
      <div class="d">${monthLabel}.${dayLabel}</div>
      <div class="w">${year} · 星期${weekday}</div>
    </div>
  </header>

  <nav class="bar" role="tablist">${tabs}</nav>
  ${panels}

  <footer class="foot">
    <span>正文与热榜来自 60s 开放 API（github.com/vikiboss/60s）；每条来源为原文署名，无署名时标数据链路</span>
    <span>页面高度按浏览器实测像素分页 · 点图查看原尺寸</span>
  </footer>
</div>

<div class="lightbox" id="lb" data-open="false"><img alt=""></div>

<script>
const tabs = [...document.querySelectorAll('.tab')]
const panels = [...document.querySelectorAll('.panel')]
tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)))
    panels.forEach((p) => {
      p.dataset.active = String(p.dataset.panel === tab.dataset.tab)
    })
  })
})
const lb = document.getElementById('lb')
const lbImg = lb.querySelector('img')
document.querySelectorAll('.shot').forEach((btn) => {
  btn.addEventListener('click', () => {
    lbImg.src = btn.querySelector('img').src
    lb.dataset.open = 'true'
  })
})
lb.addEventListener('click', () => (lb.dataset.open = 'false'))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') lb.dataset.open = 'false'
})
</script>
</body>
</html>`

  await mkdir(ROOT, { recursive: true })
  await writeFile(path.join(ROOT, 'index.html'), html, 'utf8')
  console.log(`web → index.html（${totalPages} 张图 / ${keys.length} 个平台）`)
  return html
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const digest = JSON.parse(await readFile(path.join(ROOT, 'data/digest.json'), 'utf8'))
  await buildWeb(digest)
}
