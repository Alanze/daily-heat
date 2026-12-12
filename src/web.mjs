import { mkdir, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { rootDir } from './lib/http.mjs'
import { PLATFORMS } from './lib/platforms.mjs'

const ROOT = rootDir()
const SHOTS = path.join(ROOT, 'platform-demos/shots')

const esc = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/** 群里直接发的文案：标题 + 来源，不带排版符号 */
function shareText(digest) {
  const news = digest.brief?.news ?? []
  const lines = [
    `每日热度 · ${digest.meta.date} ${digest.meta.weekday}`,
    `${news.length} 条要闻 · ${digest.meta.mediaCount} 家媒体`,
    '',
  ]
  news.forEach((item, index) => {
    lines.push(`${index + 1}. ${item.text}`)
    lines.push(`   ${[item.source, item.timeLabel].filter(Boolean).join(' · ')}`)
  })
  return lines.join('\n')
}

async function pageFiles() {
  try {
    const names = await readdir(SHOTS)
    return names.filter((name) => name.endsWith('.png'))
  } catch {
    return []
  }
}

export async function buildWeb(digest) {
  const news = digest.brief?.news ?? []
  const files = await pageFiles()
  const text = shareText(digest)

  const platformPanels = Object.values(PLATFORMS)
    .map((platform, index) => {
      const pages = files
        .filter((name) => name.startsWith(`${platform.key}-`))
        .map((name) => ({ name, page: name.replace(`${platform.key}-`, '').replace('.png', '') }))
        .sort((a, b) =>
          a.page === 'cover' ? -1 : b.page === 'cover' ? 1 : a.page.localeCompare(b.page),
        )

      const thumbs = pages
        .map(
          (entry) => `<figure class="plate">
        <img src="platform-demos/shots/${esc(entry.name)}" alt="${esc(platform.label)} ${esc(entry.page)}" loading="lazy">
        <figcaption>${entry.page === 'cover' ? '封面' : esc(entry.page.toUpperCase())}
          <a href="platform-demos/shots/${esc(entry.name)}" download>存图</a>
        </figcaption>
      </figure>`,
        )
        .join('')

      return `<section class="panel" data-platform="${platform.key}" ${index === 0 ? 'data-active="true"' : ''}>
      <div class="spec">
        <h3>${esc(platform.label)}</h3>
        <div class="sub">${esc(platform.sub)}</div>
        <dl>
          <dt>画布</dt><dd>${platform.canvas.width} × ${platform.canvas.height}</dd>
          <dt>比例</dt><dd>${esc(platform.ratioNote)}</dd>
          <dt>正文</dt><dd>${platform.body}px</dd>
          <dt>页数</dt><dd>${pages.length} 页</dd>
        </dl>
        <p class="note">${esc(platform.copy)}</p>
      </div>
      <div class="plates">${thumbs || '<p class="empty">还没有出图，运行 npm run daily</p>'}</div>
    </section>`
    })
    .join('')

  const tabs = Object.values(PLATFORMS)
    .map(
      (platform, index) =>
        `<button class="tab" data-target="${platform.key}" ${index === 0 ? 'aria-selected="true"' : ''}>${esc(platform.label)}</button>`,
    )
    .join('')

  const rows = news
    .map(
      (item) => `<li class="row">
        <span class="no">${String(item.index).padStart(2, '0')}</span>
        <div class="body">
          <a class="ttl" href="${esc(item.link)}" target="_blank" rel="noopener">${esc(item.text)}</a>
          ${item.detail ? `<p class="det">${esc(item.detail)}</p>` : ''}
          <div class="meta2"><span class="chip">${esc(item.channel)}</span>· ${esc(item.source)} · ${esc(item.timeLabel)}</div>
        </div>
      </li>`,
    )
    .join('')

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>每日热度 · ${esc(digest.meta.date)} 要闻</title>
<meta name="description" content="从新闻机构自己的 RSS 抓取 ${news.length} 条要闻，按微信、小红书、抖音、QQ 各自的规格出图，可直接发群。">
<style>
*{margin:0;padding:0;box-sizing:border-box}
:root{
  --paper:#FAF9F4; --ink:#14130F; --sub:#4A4740; --faint:#8B8577;
  --line:#D8D3C4; --line2:#E7E3D6; --accent:#B3261E;
  --serif:"SimSun","Songti SC","Noto Serif CJK SC",serif;
  --sans:"SimHei","Microsoft YaHei","Noto Sans CJK SC",sans-serif;
  --mono:"Cascadia Mono",Consolas,"Courier New",monospace;
}
body{background:var(--paper);color:var(--ink);font-family:var(--serif);line-height:1.6;
  -webkit-font-smoothing:antialiased}
.wrap{max-width:1180px;margin:0 auto;padding:0 28px}

header{border-bottom:1px solid var(--ink);padding:34px 0 0}
.hrow{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;padding-bottom:14px}
.brand{font-family:var(--sans);font-size:38px;font-weight:500;letter-spacing:-0.01em;line-height:1}
.brand em{font-style:normal;color:var(--accent)}
.when{text-align:right;font-family:var(--mono);font-size:13px;color:var(--sub);letter-spacing:0.02em}
.when b{display:block;font-family:var(--sans);font-size:26px;font-weight:400;color:var(--ink);letter-spacing:-0.02em}
.strip{display:flex;gap:26px;flex-wrap:wrap;border-top:2px solid var(--ink);padding:11px 0;
  font-family:var(--sans);font-size:12.5px;letter-spacing:0.06em;color:var(--sub)}
.strip b{font-family:var(--mono);font-size:15px;font-weight:400;color:var(--ink);margin-right:5px}

main{display:grid;grid-template-columns:1fr 392px;gap:52px;padding:38px 0 8px;align-items:start}
h2{font-family:var(--sans);font-size:13px;font-weight:400;letter-spacing:0.18em;color:var(--accent);
  margin-bottom:16px}

.list{list-style:none;border-top:1px solid var(--ink)}
.row{display:flex;gap:13px;padding:15px 0;border-bottom:1px solid var(--line2)}
.row .no{font-family:var(--mono);font-size:12px;color:var(--accent);min-width:22px;padding-top:6px}
.row .body{flex:1;min-width:0}
.ttl{font-family:var(--sans);font-size:17.5px;line-height:1.45;color:var(--ink);text-decoration:none;
  display:block;font-weight:500;letter-spacing:0.004em}
.ttl:hover{color:var(--accent);text-decoration:underline;text-underline-offset:3px}
.det{margin-top:5px;font-size:13.8px;line-height:1.6;color:var(--sub)}
.meta2{margin-top:7px;font-family:var(--sans);font-size:11.5px;color:var(--faint);letter-spacing:0.04em}
.chip{color:var(--faint);margin-right:3px}

.tabs{display:flex;gap:0;border-bottom:1px solid var(--ink);margin-bottom:22px}
.tab{appearance:none;background:none;border:0;border-bottom:2px solid transparent;padding:0 16px 9px;
  font-family:var(--sans);font-size:13.5px;color:var(--faint);cursor:pointer;letter-spacing:0.04em;
  margin-bottom:-1px;transition:color .15s}
.tab:first-child{padding-left:0}
.tab[aria-selected="true"]{color:var(--ink);border-bottom-color:var(--accent)}
.tab:hover{color:var(--ink)}
.panel{display:none}
.panel[data-active="true"]{display:block}
.spec h3{font-family:var(--sans);font-size:17px;font-weight:500;letter-spacing:0.01em}
.spec .sub{font-size:12.5px;color:var(--faint);letter-spacing:0.04em;margin-top:4px;font-family:var(--sans)}
.spec dl{display:grid;grid-template-columns:56px 1fr;gap:3px 10px;margin:14px 0 0;
  font-family:var(--sans);font-size:12px;color:var(--sub)}
.spec dt{color:var(--faint)}
.spec dd{font-family:var(--mono);font-size:12px}
.spec .note{margin-top:12px;font-size:12.5px;line-height:1.65;color:var(--faint);border-left:2px solid var(--line);
  padding-left:10px}
.plates{display:grid;grid-template-columns:1fr;gap:18px;margin-top:20px}
.plate{border:1px solid var(--line);background:#fff;padding:6px}
.plate img{width:100%;height:auto;display:block}
.plate figcaption{display:flex;justify-content:space-between;font-family:var(--sans);font-size:11.5px;
  color:var(--faint);margin-top:7px;padding:0 1px;letter-spacing:0.04em}
.plate figcaption a{color:var(--accent);text-decoration:none}
.plate figcaption a:hover{text-decoration:underline}
.empty{font-size:13px;color:var(--faint)}

section.block{border-top:1px solid var(--ink);padding:34px 0 40px}
section.block > h2{margin-bottom:18px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:44px;align-items:start}

.codebox{position:relative;border:1px solid var(--line);background:#fff}
.codebox pre{font-family:var(--mono);font-size:12.5px;line-height:1.75;padding:18px 20px;overflow:auto;
  max-height:270px;white-space:pre-wrap;color:var(--sub)}
.copy{position:absolute;top:10px;right:10px;appearance:none;border:1px solid var(--line);background:var(--paper);
  font-family:var(--sans);font-size:11.5px;padding:5px 11px;cursor:pointer;color:var(--sub);letter-spacing:0.04em}
.copy:hover{border-color:var(--ink);color:var(--ink)}
.copy[data-done="true"]{color:var(--accent);border-color:var(--accent)}

table{width:100%;border-collapse:collapse;font-family:var(--mono);font-size:12.5px}
th,td{text-align:left;padding:9px 10px 9px 0;border-bottom:1px solid var(--line2);vertical-align:top}
th{font-family:var(--sans);font-size:11px;letter-spacing:0.16em;color:var(--faint);font-weight:400;
  border-bottom:1px solid var(--line)}
td code{color:var(--accent)}
.hint{font-family:var(--sans);font-size:12px;color:var(--faint);margin-top:12px;line-height:1.8}
kbd{font-family:var(--mono);background:#fff;border:1px solid var(--line);padding:1px 5px;font-size:11.5px}

.groups{display:grid;grid-template-columns:repeat(2,1fr);gap:1px;background:var(--line);border:1px solid var(--line)}
.group{background:var(--paper);padding:22px 22px 24px}
.group h4{font-family:var(--sans);font-size:15px;font-weight:500;display:flex;align-items:baseline;gap:8px}
.group h4 span{font-family:var(--mono);font-size:10.5px;color:var(--faint);letter-spacing:0.08em;font-weight:400}
.group .way{margin-top:12px;font-size:13.5px;line-height:1.75;color:var(--sub)}
.group .way b{font-family:var(--sans);font-weight:500;color:var(--ink)}
.group ol{margin:10px 0 0 16px;font-size:13px;line-height:1.85;color:var(--sub)}
.group .flag{display:inline-block;font-family:var(--sans);font-size:10.5px;letter-spacing:0.08em;
  border:1px solid var(--line);padding:1px 6px;color:var(--faint);margin-top:12px}
.group .flag.ok{color:#1F6B3B;border-color:#BFD8C7}
.group .flag.half{color:#8A5A12;border-color:#E0CDB0}

footer{border-top:2px solid var(--ink);padding:22px 0 46px;font-family:var(--sans);font-size:11.5px;
  color:var(--faint);line-height:1.9;display:flex;justify-content:space-between;gap:30px;flex-wrap:wrap}
footer a{color:var(--sub)}

@media (max-width:900px){
  main{grid-template-columns:1fr;gap:36px}
  .two,.groups{grid-template-columns:1fr}
  .brand{font-size:30px}
}
</style>
</head>
<body>
<div class="wrap">

<header>
  <div class="hrow">
    <div class="brand">每日<em>热度</em></div>
    <div class="when"><b>${esc(digest.meta.date.replace(/-/g, '.'))}</b>${esc(digest.meta.weekday)}</div>
  </div>
  <div class="strip">
    <span><b>${news.length}</b>条要闻</span>
    <span><b>${digest.meta.sourceCount}</b>个信源</span>
    <span><b>${digest.meta.mediaCount}</b>家媒体</span>
    <span><b>${new Set(news.map((item) => item.channel)).size}</b>个频道</span>
    <span><b>${esc(digest.meta.updatedLabel)}</b>更新</span>
    <span style="margin-left:auto">每条可点回原文</span>
  </div>
</header>

<main>
  <div>
    <h2>今日要闻</h2>
    <ul class="list">${rows}</ul>
  </div>
  <div>
    <h2>分发图</h2>
    <div class="tabs">${tabs}</div>
    ${platformPanels}
  </div>
</main>

<section class="block">
  <div class="two">
    <div>
      <h2>群消息文案</h2>
      <div class="codebox">
        <button class="copy" data-copy>复制</button>
        <pre id="share">${esc(text)}</pre>
      </div>
      <p class="hint">纯文本，没有排版符号，粘进微信群、QQ 群、小红书评论区都不会散。</p>
    </div>
    <div>
      <h2>接口</h2>
      <table>
        <tr><th>端点</th><th>说明</th></tr>
        <tr><td><code>/v1/daily</code></td><td>今日要闻 JSON，支持 <kbd>limit</kbd> <kbd>channel</kbd> <kbd>source</kbd> <kbd>q</kbd></td></tr>
        <tr><td><code>/v1/daily?encoding=text</code></td><td>纯文本，可直接转发</td></tr>
        <tr><td><code>/v1/daily?encoding=image</code></td><td>封面 PNG，加 <kbd>platform=qq</kbd> 换平台</td></tr>
        <tr><td><code>/v1/sources</code></td><td>信源清单与本次抓取失败情况</td></tr>
        <tr><td><code>/v1/meta</code></td><td>生成时间、条数、统计</td></tr>
        <tr><td><code>/v1/platforms</code></td><td>四平台规格</td></tr>
      </table>
      <p class="hint">本地跑起来：<kbd>npm run serve</kbd>，默认 4321 端口。所有接口带 CORS，网页和机器人可直接调。</p>
    </div>
  </div>
</section>

<section class="block">
  <h2>接进群</h2>
  <div class="groups">
    <div class="group">
      <h4>QQ 群 <span>KOISHI + ONEBOT</span></h4>
      <div class="way">仓库里的 <b>koishi/</b> 是标准 koishi 插件。群里发 <b>/60s</b> 出图，<b>/60s text</b> 出文字，也可以开定时推送。</div>
      <ol>
        <li>装 koishi，接 OneBot 适配器（NapCat / Lagrange）</li>
        <li>把 koishi 目录放进插件路径，重启</li>
        <li>群里发 /60s 试一下</li>
      </ol>
      <span class="flag ok">可直接接入</span>
    </div>
    <div class="group">
      <h4>微信群 <span>企微机器人 / WEBHOOK</span></h4>
      <div class="way">个人微信群没有开放接口。可行的是<b>企业微信群机器人</b>：建群 → 添加机器人 → 复制 webhook → 填进 <b>config.json</b>，<kbd>npm run push</kbd> 就会把图和文案发进去。个人群只能手动转发。</div>
      <ol>
        <li>企业微信群 → 群机器人 → 复制 Webhook</li>
        <li>写进 config.json 的 webhooks 数组</li>
        <li>npm run push 推送当天内容</li>
      </ol>
      <span class="flag ok">企微可直接接入</span>
    </div>
    <div class="group">
      <h4>小红书群 <span>无开放接口</span></h4>
      <div class="way">小红书没有面向个人开发者的群消息接口，号称能自动发的基本都是模拟登录，容易封号。可行的是<b>半自动</b>：这里的 3:4 图正好是笔记规格，存图发笔记，群里顺手分享。</div>
      <ol>
        <li>从「小红书」面板存封面和内页</li>
        <li>发笔记（首图用封面，内页按顺序）</li>
        <li>群消息用「群消息文案」那段纯文本</li>
      </ol>
      <span class="flag half">半自动</span>
    </div>
    <div class="group">
      <h4>抖音群 <span>无开放接口</span></h4>
      <div class="way">抖音群同样没有开放接口。9:16 图对应图文模式，可存图发图文作品，再用群消息文案在群里说一句。「抖音」面板的图已经避开底部操作栏和右侧按钮列。</div>
      <ol>
        <li>存 9:16 的图，发图文作品</li>
        <li>群里用纯文本文案带上话题</li>
      </ol>
      <span class="flag half">半自动</span>
    </div>
  </div>
</section>

<footer>
  <div>
    标题与导语抓自新闻机构自己发布的 RSS：${[...new Set(digest.brief.sources.map((s) => s.name))].map(esc).join('、')}。<br>
    未改写原文、未编造来源；抓取失败的源会在 /v1/sources 里列出来。
  </div>
  <div style="text-align:right">
    ${esc(digest.meta.attribution)}<br>
    <a href="https://github.com/Alanze/daily-heat">github.com/Alanze/daily-heat</a>
  </div>
</footer>

</div>
<script>
const tabs = document.querySelectorAll('.tab')
tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabs.forEach((other) => other.setAttribute('aria-selected', String(other === tab)))
    document.querySelectorAll('.panel').forEach((panel) => {
      panel.dataset.active = String(panel.dataset.platform === tab.dataset.target)
    })
  })
})

const copyBtn = document.querySelector('[data-copy]')
copyBtn?.addEventListener('click', async () => {
  const text = document.getElementById('share').textContent
  try {
    await navigator.clipboard.writeText(text)
    copyBtn.dataset.done = 'true'
    copyBtn.textContent = '已复制'
    setTimeout(() => {
      copyBtn.dataset.done = 'false'
      copyBtn.textContent = '复制'
    }, 1600)
  } catch {
    copyBtn.textContent = '请手动选中复制'
  }
})
</script>
</body>
</html>`

  await mkdir(ROOT, { recursive: true })
  await writeFile(path.join(ROOT, 'index.html'), html, 'utf8')
  console.log(`web → index.html（${files.length} 张图 / ${Object.keys(PLATFORMS).length} 个平台）`)
}

// 允许单独执行：node src/web.mjs
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { readFile } = await import('node:fs/promises')
  const digest = JSON.parse(await readFile(path.join(ROOT, 'data/digest.json'), 'utf8'))
  await buildWeb(digest)
}
