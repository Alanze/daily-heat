/**
 * 把当天内容推到群里。
 *
 * 读项目根目录的 config.json，逐条发送。支持：
 *   wechatferry  本机运行的微信 hook 服务（个人微信群，需自行承担风险）
 *   telegram     Telegram Bot
 *   webhook      任何接受 JSON POST 的服务（自建转发、飞书/钉钉中转都行）
 *   manual       不发，只把文案和图路径打印出来，人工转发（零风险）
 *
 * 用法：
 *   node scripts/push.mjs                 推全部 target
 *   node scripts/push.mjs --only wecom    只推某类
 *   node scripts/push.mjs --dry           只打印将要发什么，不发
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { rootDir } from '../src/lib/http.mjs'

const ROOT = rootDir()
const args = process.argv.slice(2)
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null
const dry = args.includes('--dry')

async function loadConfig() {
  try {
    const raw = await readFile(path.join(ROOT, 'config.json'), 'utf8')
    return JSON.parse(raw)
  } catch {
    return null
  }
}

async function loadDigest() {
  return JSON.parse(await readFile(path.join(ROOT, 'data/digest.json'), 'utf8'))
}

/** 群消息文案：和网页上的「群消息文案」一致 */
function shareText(digest) {
  const news = digest.brief?.news ?? []
  const lines = [`每日热度 · ${digest.meta.date} ${digest.meta.weekday}`, '']
  news.forEach((item, index) => {
    lines.push(`${index + 1}. ${item.text}`)
    lines.push(`   ${[item.source, item.timeLabel].filter(Boolean).join(' · ')}`)
  })
  return lines.join('\n')
}

async function readCover(platform) {
  return readFile(path.join(ROOT, 'platform-demos/shots', `${platform}-cover.png`))
}

/**
 * 个人微信群：走本机 WeChatFerry 的 HTTP 服务。
 * 微信没有开放群接口，这条路依赖 hook 客户端，版本受限、违反用户协议，
 * 只建议拿小号在本机体验，不要拿主号长期跑。
 */
async function pushWechatferry(target, digest) {
  const base = (target.baseUrl || 'http://127.0.0.1:5000').replace(/\/+$/, '')
  const room = target.roomId
  if (!room) throw new Error('缺少 roomId（群 id，形如 xxxx@chatroom）')

  const imagePath = path.join(ROOT, 'platform-demos/shots', `${target.platform || 'wechat'}-cover.png`)

  // 先发图，再发文字。不同封装的路由名不完全一致，这里按 wcf 常见约定调用
  const sendImage = await fetch(`${base}/send-image`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ receiver: room, path: imagePath }),
  })
  if (!sendImage.ok) throw new Error(`发图失败 HTTP ${sendImage.status}`)

  const sendText = await fetch(`${base}/send-text`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ receiver: room, msg: shareText(digest) }),
  })
  if (!sendText.ok) throw new Error(`发文字失败 HTTP ${sendText.status}`)
}

/** 不发出去，只打印出来，人工复制粘贴——零风险那条路 */
async function pushManual(target, digest) {
  const platform = target.platform || 'wechat'
  console.log(`  --- 复制以下文案，配图 platform-demos/shots/${platform}-cover.png ---`)
  console.log(shareText(digest))
  console.log('  --- 完 ---')
}

async function pushTelegram(target, digest) {
  if (!target.token || !target.chatId) throw new Error('缺少 token 或 chatId')
  const buffer = await readCover(target.platform || 'qq')
  const form = new FormData()
  form.append('chat_id', String(target.chatId))
  form.append('caption', shareText(digest).slice(0, 1024))
  form.append('photo', new Blob([buffer], { type: 'image/png' }), 'daily.png')

  const res = await fetch(`https://api.telegram.org/bot${target.token}/sendPhoto`, {
    method: 'POST',
    body: form,
  })
  const body = await res.json()
  if (!body.ok) throw new Error(`Telegram 返回：${body.description}`)
}

/** 通用 webhook：给自建转发服务，图片用 URL，服务端自己下载 */
async function pushWebhook(target, digest, config) {
  const platform = target.platform || 'qq'
  const imageUrl = config.baseUrl
    ? `${config.baseUrl.replace(/\/+$/, '')}/platform-demos/shots/${platform}-cover.png`
    : ''
  const res = await fetch(target.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: `每日热度 ${digest.meta.date}`,
      text: shareText(digest),
      imageUrl,
      platform,
      count: digest.meta.count,
      updatedAt: digest.meta.generatedAt,
    }),
  })
  if (!res.ok) throw new Error(`webhook 返回 ${res.status}`)
}

const PUSHERS = { wechatferry: pushWechatferry, telegram: pushTelegram, webhook: pushWebhook, manual: pushManual }

async function main() {
  const config = await loadConfig()
  if (!config) {
    console.log('没有 config.json。复制 config.example.json 改一改再跑。')
    return
  }
  const targets = (config.targets || []).filter((target) => !only || target.type === only)
  if (!targets.length) {
    console.log('config.json 里没有可推送的 target')
    return
  }

  const digest = await loadDigest()
  console.log(`内容：${digest.meta.date} · ${digest.meta.count} 条 · ${digest.meta.mediaCount} 家媒体`)

  for (const target of targets) {
    const label = `${target.type}${target.name ? `(${target.name})` : ''}`
    const pusher = PUSHERS[target.type]
    if (!pusher) {
      console.log(`  跳过 ${label}：不支持的 type`)
      continue
    }
    if (dry) {
      console.log(`  [dry] 会推送到 ${label}，平台 ${target.platform || 'qq'}`)
      continue
    }
    try {
      await pusher(target, digest, config)
      console.log(`  ✓ ${label}`)
    } catch (error) {
      console.log(`  ✗ ${label}：${error.message}`)
    }
  }
}

main().catch((error) => {
  console.error('push failed:', error.message)
  process.exitCode = 1
})
