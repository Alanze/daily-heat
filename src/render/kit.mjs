/**
 * 共用零件：所有字号从 --body（平台正文基准）派生，换平台只改一个变量。
 */

export const FONT_STACK = {
  serif: '"SimSun","Songti SC","Noto Serif CJK SC",serif',
  sans: '"SimHei","Microsoft YaHei","Noto Sans CJK SC",sans-serif',
  num: 'Georgia,"Times New Roman",serif',
  kai: '"KaiTi","STKaiti",serif',
}

export function sheet({ platform, css, body, title }) {
  const { canvas, safe, body: bodySize, key } = platform
  const vars = `
  --body:${bodySize}px;
  --pad-t:${safe.top}px;
  --pad-r:${safe.right}px;
  --pad-b:${safe.bottom}px;
  --pad-l:${safe.left}px;`
  return `<!DOCTYPE html>
<html lang="zh-CN" data-platform="${key}">
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  :root{${vars}}
  html,body{width:${canvas.width}px;height:${canvas.height}px;overflow:hidden;background:#fff}
  body{-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
  img{display:block}
  ${css}
</style>
</head>
<body>
${body}
</body>
</html>`
}

/** 条目末尾的来源注：小一号、灰、带破折号，像页边批注 */
export function sourceNote(entry, extraClass = '') {
  const text = entry?.sourceText || ''
  if (!text) return ''
  return `<span class="src ${extraClass}">— ${text}</span>`
}

/** 页码：纸感用数字而非圆点，避免和图标语言冲突 */
export function pager(current, total) {
  const pad = (n) => String(n).padStart(2, '0')
  const progress = total > 0 ? Math.round((current / total) * 100) : 0
  return `<div class="pager">
    <span class="cur">${pad(current)}</span><span class="sep">/</span><span class="tot">${pad(total)}</span>
    <span class="track"><i style="width:${progress}%"></i></span>
  </div>`
}

/** 分页引导：封面用一句明确的"续下页"，替代含糊的"其余 N 条" */
export function continuation(total) {
  if (total <= 1) return ''
  return `<div class="cont">共 ${total} 页 · 续下页</div>`
}

export const KIT_CSS = `
.src{display:inline-block;font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.46);
  color:#7A7568;letter-spacing:0.04em;line-height:1.5;white-space:nowrap}
.pager{display:flex;align-items:baseline;gap:6px;font-family:${FONT_STACK.num};color:#14130F}
.pager .cur{font-size:calc(var(--body) * 0.62);letter-spacing:-0.01em}
.pager .sep{font-size:calc(var(--body) * 0.42);color:#B9B3A4}
.pager .tot{font-size:calc(var(--body) * 0.42);color:#7A7568}
.pager .track{display:block;width:calc(var(--body) * 2.6);height:2px;background:#DDD7C8;margin-left:10px;
  position:relative;align-self:center}
.pager .track i{position:absolute;left:0;top:0;height:2px;background:#B3261E}
.cont{font-family:${FONT_STACK.sans};font-size:calc(var(--body) * 0.5);letter-spacing:0.18em;color:#8C8778;
  text-align:right;margin-top:calc(var(--body) * 0.5)}
`
