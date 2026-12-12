import { getJson, unwrap } from './http.mjs'

export const SOURCES = {
  brief: { path: '/v2/60s', ttl: 30 * 60_000 },
  weibo: { path: '/v2/weibo', ttl: 10 * 60_000, label: '微博', short: '微博' },
  zhihu: { path: '/v2/zhihu', ttl: 10 * 60_000, label: '知乎', short: '知乎' },
  bili: { path: '/v2/bili', ttl: 10 * 60_000, label: '哔哩哔哩', short: 'B站' },
  douyin: { path: '/v2/douyin', ttl: 10 * 60_000, label: '抖音', short: '抖音' },
  history: { path: '/v2/today_in_history', ttl: 6 * 60 * 60_000 },
  moyu: { path: '/v2/moyu', ttl: 60 * 60_000 },
}

const clamp = (value, max) => (typeof value === 'string' ? value.slice(0, max) : value)

function formatHot(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return ''
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(1)}亿`
  if (value >= 10_000) return `${Math.round(value / 10_000)}万`
  return String(value)
}

function normalizeHotList(raw, limit) {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, limit).map((item, index) => ({
    rank: index + 1,
    title: clamp(String(item.title || item.name || ''), 80),
    hot: formatHot(item.hot_value ?? item.hot ?? item.score),
    hotRaw: Number(item.hot_value ?? item.hot ?? item.score) || 0,
    cover: item.cover || '',
    link: item.link || item.url || '',
  }))
}

export async function loadBrief(options = {}) {
  const response = await getJson(SOURCES.brief.path, { ttl: SOURCES.brief.ttl, force: options.force })
  const data = unwrap(response)
  const news = (Array.isArray(data.news) ? data.news : []).map((text, index) => ({
    index: index + 1,
    text: String(text).trim(),
  }))
  return {
    date: data.date || '',
    weekday: data.day_of_week || '',
    lunar: data.lunar_date || '',
    tip: data.tip || '',
    news,
    image: data.image || '',
    cacheState: response.cacheState,
    fetchedAt: response.fetchedAt,
  }
}

export async function loadHot(key, options = {}) {
  const source = SOURCES[key]
  if (!source) throw new Error(`unknown source ${key}`)
  const response = await getJson(source.path, { ttl: source.ttl, force: options.force })
  const items = normalizeHotList(unwrap(response), options.limit ?? 12)
  return {
    key,
    label: source.label,
    short: source.short,
    items,
    cacheState: response.cacheState,
    fetchedAt: response.fetchedAt,
  }
}

export async function loadWeather(city = '上海', options = {}) {
  const response = await getJson(`/v2/weather/realtime?query=${encodeURIComponent(city)}`, {
    ttl: 15 * 60_000,
    force: options.force,
    key: `weather-${city}`,
  })
  const data = unwrap(response)
  const weather = data.weather || {}
  const air = data.air_quality || {}
  return {
    city: data.location?.city || city,
    condition: weather.condition || '',
    temperature: weather.temperature,
    feelsLike: weather.feels_like,
    humidity: weather.humidity,
    wind: [weather.wind_direction, weather.wind_power].filter(Boolean).join(' '),
    aqi: air.aqi,
    quality: air.quality || '',
    sunrise: data.sunrise?.sunrise_desc || '',
    sunset: data.sunrise?.sunset_desc || '',
    cacheState: response.cacheState,
  }
}

export async function loadHistory(options = {}) {
  const response = await getJson(SOURCES.history.path, { ttl: SOURCES.history.ttl, force: options.force })
  const data = unwrap(response)
  const items = (Array.isArray(data.items) ? data.items : []).slice(0, options.limit ?? 5).map((item) => ({
    year: String(item.year || ''),
    title: String(item.title || '').trim(),
  }))
  return { date: data.date || '', items, cacheState: response.cacheState }
}

export async function loadMoyu(options = {}) {
  const response = await getJson(SOURCES.moyu.path, { ttl: SOURCES.moyu.ttl, force: options.force })
  const data = unwrap(response)
  return {
    quote: data.moyuQuote || '',
    week: data.progress?.week ?? null,
    year: data.progress?.year ?? null,
    nextWeekend: data.nextWeekend ?? null,
    cacheState: response.cacheState,
  }
}
