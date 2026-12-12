import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(fileURLToPath(import.meta.url), '../../..')
export const CACHE_DIR = path.join(ROOT, 'data/cache')

/**
 * 60s API 主域名在部分地区连通性差，且频繁触发 Cloudflare 1015 限流。
 * 按顺序尝试，单实例连续失败或返回 429 时进入冷却。
 */
export const INSTANCES = [
  'https://60s.viki.moe',
  'https://60s.crystelf.top',
  'https://api.cczo.cc/60s',
  'https://60s.7se.cn',
  'https://60s.mizhoubaobei.top',
  'https://60s.tmini.net',
]

const DEFAULT_TIMEOUT = 12_000
const MIN_GAP = 900
const COOLDOWN_MS = 90_000

const cooling = new Map()
const state = { lastRequestAt: 0 }

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const slug = (value) =>
  value
    .replace(/^\/v2\//, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '') || 'root'

async function readCache(key) {
  try {
    const raw = await readFile(path.join(CACHE_DIR, `${key}.json`), 'utf8')
    const entry = JSON.parse(raw)
    if (entry && typeof entry === 'object' && 'payload' in entry) return entry
  } catch {}
  return null
}

async function writeCache(key, entry) {
  await mkdir(CACHE_DIR, { recursive: true })
  await writeFile(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(entry, null, 2), 'utf8')
}

async function throttle() {
  const wait = state.lastRequestAt + MIN_GAP - Date.now()
  if (wait > 0) await sleep(wait)
  state.lastRequestAt = Date.now()
}

async function requestOnce(base, apiPath, timeout) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(`${base}${apiPath}`, {
      signal: controller.signal,
      headers: {
        accept: 'application/json',
        'user-agent': 'daily-brief/1.0 (+https://github.com/Alanze)',
      },
    })
    if (res.status === 429) {
      cooling.set(base, Date.now() + COOLDOWN_MS)
      return { ok: false, reason: 'rate-limited' }
    }
    if (!res.ok) return { ok: false, reason: `http-${res.status}` }
    const text = await res.text()
    const json = JSON.parse(text)
    return { ok: true, json }
  } catch (error) {
    return { ok: false, reason: error.name === 'AbortError' ? 'timeout' : String(error.message || error) }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * @param {string} apiPath 形如 /v2/60s
 * @param {{ ttl?: number, timeout?: number, force?: boolean, key?: string }} options
 */
export async function getJson(apiPath, options = {}) {
  const { ttl = 10 * 60_000, timeout = DEFAULT_TIMEOUT, force = false } = options
  const key = options.key || slug(apiPath)
  const cached = await readCache(key)

  if (!force && cached && Date.now() - cached.fetchedAt < ttl) {
    return { ...cached, cacheState: 'fresh' }
  }

  const now = Date.now()
  const order = INSTANCES.filter((base) => !cooling.has(base) || cooling.get(base) < now)
  const attempts = order.length ? order : INSTANCES

  for (const base of attempts) {
    await throttle()
    const result = await requestOnce(base, apiPath, timeout)
    if (result.ok) {
      const entry = { key, apiPath, instance: base, fetchedAt: Date.now(), payload: result.json }
      await writeCache(key, entry)
      return { ...entry, cacheState: 'network' }
    }
    if (result.reason !== 'rate-limited') {
      cooling.set(base, Date.now() + 20_000)
    }
  }

  if (cached) return { ...cached, cacheState: 'stale' }
  throw new Error(`all instances failed for ${apiPath}`)
}

/** 兼容两种返回信封：{code:200,data} 与 {status:200,msg,data} */
export function unwrap(response) {
  const body = response && response.payload ? response.payload : response
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body
  const hasEnvelope = 'data' in body && ('code' in body || 'status' in body)
  if (!hasEnvelope) return body
  const code = body.code ?? body.status
  if (code !== 200) throw new Error(body.message || body.msg || `upstream code ${code}`)
  return body.data
}

export function rootDir() {
  return ROOT
}
