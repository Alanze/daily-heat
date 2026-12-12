import { readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { rootDir } from './lib/http.mjs'

const ROOT = rootDir()
const SHOTS = path.join(ROOT, 'platform-demos/shots')

const esc = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/**
 * 抖音群机器人形态的演示页。
 *
 * 抖音没有公开的群机器人接口，所以这里给的是「可被机器人调用的工具」这个形态本身：
 * 左边是群聊里实际会看到的样子，右边是这个工具怎么被调用、返回什么。
 * 目的是让人一眼看懂接进去之后长什么样，而不是假装已经接上了抖音。
 */
export async function buildDouyinBot(digest) {
  let files = []
  try {
    files = (await readdir(SHOTS)).filter((name) => name.startsWith('douyin-')).sort()
  } catch {}

  const cover = files.find((name) => name.includes('cover')) || files[0]
  const pages = files.filter((name) => name !== cover)
  const news = digest.brief?.news ?? []
  const top = news.slice(0, 5)

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>抖音群机器人 · 每日热度工具形态</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
:root{
  --bg:#0F0F10; --panel:#17181A; --line:#2A2B2E; --ink:#EDEDEF; --sub:#9A9CA1; --faint:#6A6C72;
  --accent:#FE2C55; --paper:#FAF9F4;
  --sans:"SimHei","Microsoft YaHei","Noto Sans CJK SC",sans-serif;
  --serif:"SimSun",serif;
  --mono:"Cascadia Mono",Consolas,monospace;
}
body{background:var(--bg);color:var(--ink);font-family:var(--sans);line-height:1.6;
  -webkit-font-smoothing:antialiased;min-height:100vh}
.wrap{max-width:1080px;margin:0 auto;padding:36px 28px 60px}
h1{font-size:22px;font-weight:500;letter-spacing:0.01em}
h1 em{font-style:normal;color:var(--accent)}
.sub{margin-top:8px;font-size:13px;color:var(--sub);line-height:1.8;max-width:640px}
.sub b{color:var(--ink);font-weight:500}
.grid{display:grid;grid-template-columns:392px 1fr;gap:44px;margin-top:34px;align-items:start}

/* 手机模拟 */
.phone{background:#000;border:1px solid var(--line);border-radius:26px;padding:10px;position:relative}
.screen{width:100%;aspect-ratio:9/19.5;background:var(--panel);border-radius:18px;overflow:hidden;
  display:flex;flex-direction:column;position:relative}
.status{display:flex;justify-content:space-between;padding:9px 16px 0;font-family:var(--mono);font-size:10px;
  color:var(--sub)}
.chathead{display:flex;align-items:center;gap:9px;padding:11px 14px;border-bottom:1px solid var(--line)}
.avatar{width:27px;height:27px;border-radius:50%;background:#2C2D31;display:flex;align-items:center;
  justify-content:center;font-size:11px;color:var(--sub)}
.chathead .t{font-size:13px}
.chathead .m{font-size:10px;color:var(--faint);margin-top:1px}
.msgs{flex:1;padding:14px 12px;display:flex;flex-direction:column;gap:11px;overflow:hidden}
.msg{display:flex;gap:8px;align-items:flex-start}
.msg .b{max-width:78%;padding:9px 12px;border-radius:12px;font-size:13px;line-height:1.55}
.msg.user{flex-direction:row-reverse}
.msg.user .b{background:var(--accent);color:#fff}
.msg.bot .b{background:#232427;color:var(--ink)}
.msg.bot .b.img{padding:5px;background:#232427}
.msg.bot .b.img img{width:100%;display:block;border-radius:8px}
.msg .who{width:24px;height:24px;border-radius:50%;background:#2C2D31;display:flex;align-items:center;
  justify-content:center;font-size:10px;color:var(--sub);flex:none}
.msg.bot .b .cap{margin-top:7px;font-size:11.5px;color:var(--sub);padding:0 3px 2px}
.linkcard{margin-top:8px;border-top:1px solid var(--line);padding-top:7px;font-size:11px;color:var(--sub);
  display:flex;justify-content:space-between;gap:8px}
.input{border-top:1px solid var(--line);padding:9px 12px;display:flex;gap:8px;align-items:center}
.input .box{flex:1;background:#232427;border-radius:16px;padding:7px 12px;font-size:11.5px;color:var(--faint)}
.input .send{width:27px;height:27px;border-radius:50%;background:var(--accent);flex:none}

/* 右侧说明 */
h2{font-size:12px;letter-spacing:0.26em;color:var(--faint);font-weight:400;margin-bottom:12px}
.card{background:var(--panel);border:1px solid var(--line);padding:18px 20px;margin-bottom:16px}
.card h3{font-size:14px;font-weight:500;margin-bottom:10px}
pre{font-family:var(--mono);font-size:11.5px;line-height:1.8;color:var(--sub);white-space:pre-wrap;
  overflow:auto;max-height:260px}
pre b{color:var(--ink);font-weight:400}
.note{font-size:12px;color:var(--faint);line-height:1.85}
.note b{color:var(--sub);font-weight:500}
ul{margin:8px 0 0 16px;font-size:12.5px;color:var(--sub);line-height:1.9}
.tag{display:inline-block;font-family:var(--mono);font-size:10.5px;border:1px solid var(--line);
  padding:1px 7px;color:var(--faint);margin-right:6px}
.gallery{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}
.gallery a{border:1px solid var(--line);display:block;padding:4px;background:#0B0B0C}
.gallery img{width:100%;display:block}
@media (max-width:880px){.grid{grid-template-columns:1fr}.phone{max-width:392px;margin:0 auto}}
</style>
</head>
<body>
<div class="wrap">
  <h1>抖音群里的<em>工具形态</em></h1>
  <p class="sub">
    抖音没有公开的群机器人接口，所以这里不假装已经接上。<b>能确定的是：机器人拿到的应该是一张 9:16 的图 + 一段已经排好序的文字 + 一个可点回原文的链接。</b>
    下面左边是这个形态在群聊里长什么样，右边是机器人怎么调到这份内容。
  </p>

  <div class="grid">
    <div class="phone">
      <div class="screen">
        <div class="status"><span>9:41</span><span>5G</span></div>
        <div class="chathead">
          <div class="avatar">群</div>
          <div><div class="t">每日要闻</div><div class="m">${esc(String(digest.meta.count))} 条 · 每日 08:00 更新</div></div>
        </div>
        <div class="msgs">
          <div class="msg user"><div class="b">今日要闻</div><div class="who">我</div></div>
          <div class="msg bot">
            <div class="who">热</div>
            <div class="b img">
              ${cover ? `<img src="platform-demos/shots/${esc(cover)}" alt="今日要闻">` : ''}
              <div class="cap">${esc(digest.meta.date)} · ${esc(digest.meta.weekday)} · ${esc(String(digest.meta.count))} 条</div>
            </div>
          </div>
          <div class="msg bot">
            <div class="who">热</div>
            <div class="b">
${top.map((item, i) => `              <div>${i + 1}. ${esc(item.text)}</div>`).join('\n')}
              <div class="linkcard"><span>全部 ${esc(String(digest.meta.count))} 条 · 含原文链接</span><span>查看</span></div>
            </div>
          </div>
        </div>
        <div class="input"><div class="box">发消息…</div><div class="send"></div></div>
      </div>
    </div>

    <div>
      <h2>机器人怎么调</h2>
      <div class="card">
        <h3>工具定义（OpenAI function calling 格式）</h3>
        <pre><b>{
  "name": "get_daily_news_image",
  "description": "取当天的要闻图，返回 PNG",
  "parameters": {
    "platform": "douyin"
  }
}</b>
POST  /v1/daily?encoding=image&amp;platform=douyin
→  image/png  (1080 × 1920)</pre>
      </div>

      <div class="card">
        <h3>文字部分</h3>
        <pre>GET  /v1/daily?encoding=text

每日热度 · ${esc(digest.meta.date)} ${esc(digest.meta.weekday)}

01 ${esc(news[0]?.text ?? '')}
    ${esc(news[0]?.source ?? '')} · ${esc(news[0]?.timeLabel ?? '')}
…</pre>
        <p class="note" style="margin-top:10px">纯文本，不带 markdown 符号，群聊里不会散版。</p>
      </div>

      <div class="card">
        <h3>完整工具清单</h3>
        <p class="note">服务启动后可取：<span class="tag">GET /v1/tools</span>，里面是三个函数的完整 JSON Schema，直接喂给支持 function calling 的机器人即可。</p>
        <ul>
          <li><b>get_daily_news</b> — 结构化列表，可按频道/媒体/关键词过滤</li>
          <li><b>get_daily_news_image</b> — 4 个平台规格的 PNG</li>
          <li><b>get_daily_news_text</b> — 群消息纯文本</li>
        </ul>
      </div>

      <div class="card">
        <h3>这套图的全部页</h3>
        <div class="gallery">
          ${files.map((name) => `<a href="platform-demos/shots/${esc(name)}" download><img src="platform-demos/shots/${esc(name)}" alt="${esc(name)}"></a>`).join('')}
        </div>
        <p class="note" style="margin-top:10px">共 ${files.length} 张：封面 + ${pages.length} 张内页。底部 340px、右侧 170px 已避开抖音的文案栏与按钮列。</p>
      </div>
    </div>
  </div>
</div>
</body>
</html>`

  await writeFile(path.join(ROOT, 'douyin-bot.html'), html, 'utf8')
  console.log(`web → douyin-bot.html（${files.length} 张抖音图）`)
}
