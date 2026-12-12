import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { rootDir } from './lib/http.mjs'
import { PLATFORMS } from './lib/platforms.mjs'

const ROOT = rootDir()
const port = Number(process.env.PORT || process.argv[2] || 4321)
const DIGEST = path.join(ROOT, 'data/digest.json')

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
}

// 进程内缓存：只有 digest.json 变了才重新解析
let memo = { mtime: 0, digest: null }
async function loadDigest() {
  const info = await stat(DIGEST)
  if (info.mtimeMs !== memo.mtime) {
    memo = { mtime: info.mtimeMs, digest: JSON.parse(await readFile(DIGEST, 'utf8')) }
  }
  return memo.digest
}

const json = (res, body, status = 200) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'cache-control': 'no-cache',
  })
  res.end(JSON.stringify(body, null, 2))
}

/** 纯文本：一条一行，行尾带来源，直接粘进群里就能看 */
function toText(digest, news) {
  const lines = [
    `每日热度 · ${digest.meta.date} ${digest.meta.weekday}`,
    `${news.length} 条要闻 · ${digest.meta.mediaCount} 家媒体 · 更新于 ${digest.meta.updatedLabel}`,
    '',
  ]
  news.forEach((item, index) => {
    lines.push(`${String(index + 1).padStart(2, '0')} ${item.text}`)
    if (item.detail) lines.push(`    ${item.detail}`)
    lines.push(`    —— ${[item.source, item.channel, item.timeLabel].filter(Boolean).join(' · ')}`)
  })
  if (digest.brief.news.length > news.length) {
    lines.push('', `本期共 ${digest.brief.news.length} 条，其余见网页版`)
  }
  return lines.join('\n')
}

function filterNews(digest, params) {
  let news = digest.brief?.news ?? []
  const channel = params.get('channel')
  const source = params.get('source')
  const q = params.get('q')
  if (channel) news = news.filter((item) => item.channel === channel)
  if (source) news = news.filter((item) => item.source === source)
  if (q) news = news.filter((item) => (item.text + item.detail).includes(q))
  const limit = Number(params.get('limit') || 0)
  if (limit > 0) news = news.slice(0, limit)
  return news
}

async function serveImage(res, platformKey) {
  const key = PLATFORMS[platformKey] ? platformKey : 'wechat'
  const file = path.join(ROOT, 'platform-demos/shots', `${key}-cover.png`)
  try {
    const data = await readFile(file)
    res.writeHead(200, {
      'content-type': 'image/png',
      'content-length': data.length,
      'access-control-allow-origin': '*',
      'cache-control': 'public, max-age=300',
    })
    res.end(data)
  } catch {
    json(res, { code: 404, message: `没有 ${key} 的封面图，先跑 npm run daily` }, 404)
  }
}

async function handleApi(req, res, url) {
  const params = url.searchParams
  const digest = await loadDigest().catch(() => null)
  if (!digest) {
    json(res, { code: 503, message: '还没有数据，先运行 npm run daily' }, 503)
    return
  }

  switch (url.pathname) {
    case '/v1/daily': {
      const news = filterNews(digest, params)
      const encoding = params.get('encoding') || 'json'
      if (encoding === 'text') {
        res.writeHead(200, {
          'content-type': 'text/plain; charset=utf-8',
          'access-control-allow-origin': '*',
        })
        res.end(toText(digest, news))
        return
      }
      if (encoding === 'image' || encoding === 'image-proxy') {
        await serveImage(res, params.get('platform') || 'wechat')
        return
      }
      json(res, {
        code: 200,
        message: 'ok',
        data: {
          date: digest.meta.date,
          weekday: digest.meta.weekday,
          updatedAt: digest.meta.generatedAt,
          count: news.length,
          sources: digest.meta.sourceCount,
          media: digest.meta.mediaCount,
          news,
        },
      })
      return
    }
    case '/v1/sources': {
      const health = digest.meta.failures || []
      json(res, {
        code: 200,
        data: {
          total: digest.brief.sources.length,
          ok: digest.meta.sourceCount,
          failed: health,
          list: digest.brief.sources,
        },
      })
      return
    }
    case '/v1/meta': {
      json(res, { code: 200, data: { ...digest.meta, platforms: Object.keys(PLATFORMS) } })
      return
    }
    case '/v1/tools': {
      // 给机器人/Agent 调用的工具定义，OpenAI function-calling 格式
      const raw = await readFile(path.join(ROOT, 'tools.json'), 'utf8').catch(() => null)
      if (!raw) {
        json(res, { code: 404, message: '缺少 tools.json' }, 404)
        return
      }
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'access-control-allow-origin': '*',
      })
      res.end(raw)
      return
    }
    case '/v1/platforms': {
      json(res, {
        code: 200,
        data: Object.values(PLATFORMS).map(({ key, label, sub, canvas, ratioNote, maxPages }) => ({
          key,
          label,
          sub,
          canvas,
          ratio: ratioNote,
          pages: maxPages,
        })),
      })
      return
    }
    default:
      json(res, { code: 404, message: `未知接口 ${url.pathname}` }, 404)
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${port}`)

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,OPTIONS',
      'access-control-allow-headers': 'content-type',
    })
    res.end()
    return
  }

  if (url.pathname.startsWith('/v1/')) {
    await handleApi(req, res, url)
    return
  }

  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '')
  const file = path.join(ROOT, rel)
  if (!file.startsWith(ROOT)) {
    res.writeHead(403).end('forbidden')
    return
  }
  try {
    const data = await readFile(file)
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
      'access-control-allow-origin': '*',
    })
    res.end(data)
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('not found')
  }
}).listen(port, () => {
  console.log(`服务已启动`)
  console.log(`  主站  http://localhost:${port}`)
  console.log(`  接口  http://localhost:${port}/v1/daily`)
  console.log(`  纯文本 http://localhost:${port}/v1/daily?encoding=text`)
  console.log(`  出图  http://localhost:${port}/v1/daily?encoding=image&platform=qq`)
})
