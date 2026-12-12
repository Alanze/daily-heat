export const esc = (value = '') =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

export const pad = (value, size = 2) => String(value).padStart(size, '0')

export function dateParts(iso) {
  const [year, month, day] = (iso || '').split('-').map(Number)
  const weekdays = ['日', '一', '二', '三', '四', '五', '六']
  const date = iso ? new Date(`${iso}T00:00:00+08:00`) : new Date()
  return {
    year: year || date.getFullYear(),
    month: month || date.getMonth() + 1,
    day: day || date.getDate(),
    monthLabel: pad(month || date.getMonth() + 1),
    dayLabel: pad(day || date.getDate()),
    weekday: weekdays[date.getDay()],
  }
}

export function normalizeHot(items) {
  const values = items.map((item) => item.hotRaw || 0).filter((value) => value > 0)
  if (!values.length) {
    return items.map((item, index) => ({ ...item, ratio: Math.max(0.3, 1 - index * 0.16) }))
  }
  const max = Math.max(...values)
  const min = Math.min(...values)
  return items.map((item) => ({
    ...item,
    ratio: max === min ? 1 : Math.max(0.12, (item.hotRaw - min) / (max - min) * 0.88 + 0.12),
  }))
}

export const BRIEF_SOURCE = '数据来源 · 60s 开放 API（github.com/vikiboss/60s）'

export function pageShell({ title, css, body, width = 1080, height = 1440, lang = 'zh-CN' }) {
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:${width}px;height:${height}px;overflow:hidden;background:#fff}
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

export function chooseNews(digest, start = 0, count = 6) {
  const news = digest.brief?.news ?? []
  return news.slice(start, start + count)
}
