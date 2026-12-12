/**
 * koishi-plugin-daily-heat
 *
 * 把「每日热度」接进 QQ 群（以及任何挂了 OneBot / Telegram / Discord 适配器的群）。
 *
 * 群里用法：
 *   /60s          出当天封面图（当前 config.platform 指定的平台）
 *   /60s text     出纯文本，手机上直接读
 *   /60s qq|微信|小红书|抖音   临时换一个平台出图
 *   /60s list     列出当天全部条目的标题与原文链接
 *
 * 定时推送：config.pushAt 写 "08:00"，到点推给 config.channels 里的频道。
 */

const { Schema, h } = require('koishi')

const NAME = 'daily-heat'

const PLATFORM_ALIAS = {
  qq: 'qq',
  QQ: 'qq',
  微信: 'wechat',
  wechat: 'wechat',
  小红书: 'xhs',
  xhs: 'xhs',
  抖音: 'douyin',
  douyin: 'douyin',
}

const Config = Schema.object({
  endpoint: Schema.string()
    .default('http://127.0.0.1:4321')
    .description('每日热度服务地址。机器人和服务不在同一台机器时改成局域网或公网地址。'),
  platform: Schema.union(['qq', 'wechat', 'xhs', 'douyin'])
    .default('qq')
    .description('默认出哪个平台的图。QQ 群建议 qq（1:1 一屏看完）。'),
  pushAt: Schema.string()
    .default('')
    .description('每日推送时间，格式 HH:mm（例如 08:00）。留空则只在被指令触发时出图。'),
  channels: Schema.array(Schema.string())
    .default([])
    .description('定时推送的频道，例如 ["onebot:123456789"]。留空则不推送。'),
  withText: Schema.boolean()
    .default(true)
    .description('定时推送时是否附带纯文本（有些群图片加载慢，先看到文字更好）。'),
})

/** 拿服务端的纯文本 */
async function fetchText(endpoint, platform) {
  const res = await fetch(`${endpoint}/v1/daily?encoding=text`)
  if (!res.ok) throw new Error(`服务返回 ${res.status}`)
  return res.text()
}

/** 拿封面 PNG，返回 Buffer */
async function fetchImage(endpoint, platform) {
  const res = await fetch(`${endpoint}/v1/daily?encoding=image&platform=${platform}`)
  if (!res.ok) throw new Error(`服务返回 ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

/** 拿结构化数据，用于列标题 */
async function fetchDaily(endpoint) {
  const res = await fetch(`${endpoint}/v1/daily`)
  if (!res.ok) throw new Error(`服务返回 ${res.status}`)
  const body = await res.json()
  return body.data || body
}

function resolvePlatform(input, fallback) {
  if (!input) return fallback
  return PLATFORM_ALIAS[input] || fallback
}

function apply(ctx, config) {
  const endpoint = config.endpoint.replace(/\/+$/, '')

  ctx.command('60s [mode]', '看今天的要闻，默认出一张图')
    .alias('每日热度')
    .alias('早报')
    .example('60s')
    .example('60s text')
    .example('60s 小红书')
    .action(async ({ session }, mode) => {
      const arg = (mode || '').trim()

      try {
        if (arg === 'list') {
          const data = await fetchDaily(endpoint)
          const lines = [`每日热度 · ${data.date} ${data.weekday} · ${data.count} 条`]
          data.news.forEach((item, index) => {
            lines.push(`${index + 1}. ${item.text}`)
            lines.push(`   ${[item.source, item.timeLabel].filter(Boolean).join(' · ')} ${item.link}`)
          })
          return lines.join('\n')
        }

        if (arg === 'text') {
          return await fetchText(endpoint)
        }

        const platform = resolvePlatform(arg, config.platform)
        const buffer = await fetchImage(endpoint, platform)
        return h.image(buffer, 'image/png')
      } catch (error) {
        ctx.logger(NAME).warn(error)
        return `出图失败：${error.message}\n检查 config.endpoint 是否指向正在运行的服务（npm run serve）。`
      }
    })

  // 定时推送：每分钟检查一次，到点推给订阅的频道
  if (config.pushAt && config.channels.length) {
    let lastPushed = ''
    ctx.setInterval(async () => {
      const now = new Date()
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      const dayKey = `${now.toDateString()} ${hhmm}`
      if (hhmm !== config.pushAt || lastPushed === dayKey) return
      lastPushed = dayKey

      for (const channel of config.channels) {
        try {
          const bot = ctx.bots.find((b) => `${b.platform}:${b.selfId}` === channel || b.sid === channel)
          if (!bot) {
            ctx.logger(NAME).warn(`找不到频道 ${channel} 对应的机器人`)
            continue
          }
          if (config.withText) {
            await bot.sendMessage(channel.split(':').pop(), await fetchText(endpoint))
          }
          const buffer = await fetchImage(endpoint, config.platform)
          await bot.sendMessage(channel.split(':').pop(), h.image(buffer, 'image/png'))
        } catch (error) {
          ctx.logger(NAME).warn(`推送到 ${channel} 失败：${error.message}`)
        }
      }
    }, 60_000)
  }
}

module.exports = { name: NAME, Config, apply }
