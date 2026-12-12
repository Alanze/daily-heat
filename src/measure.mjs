import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { rootDir } from './lib/http.mjs'
import { PLATFORMS } from './lib/platforms.mjs'
import { sheet } from './render/kit.mjs'
import { platformCss, platformHead, strip, footer, itemMarkup } from './render/templates/platform.mjs'

/**
 * 用浏览器实测每个平台的可用高度与每条新闻的真实排版高度。
 * 分页不再靠字宽估算，而是按真实像素切页。
 */

const ROOT = rootDir()

function probeHtml(key, platform, digest, kind) {
  const news = digest.brief?.news ?? []
  const css = `${platformCss(key)}
#measure{position:absolute;left:0;top:0;visibility:hidden;pointer-events:none}
.items{flex:1}`

  const sample = news.slice(0, 2)
  const measureList = news.map((entry, i) => `<div data-h="${i}">${itemMarkup(entry, i + 1)}</div>`).join('')

  const body = `<div class="page">
  ${platformHead({ brand: '每日<em>热度</em>', dateLabel: '12.11', weekday: '星期五', metaRight: '测量' })}
  ${kind === 'cover' && platform.coverLead !== false ? `<div class="label">今日头条</div>
  <h2 class="lead">${sample[0]?.text ?? ''}</h2>
  <div style="margin-top:calc(var(--body) * 0.18)"><span class="src">— 测量</span></div>` : ''}
  <div class="items" id="slot" ${kind === 'cover' ? '' : 'style="margin-top:calc(var(--body) * 0.5);border-top:0"'}>
    ${sample.slice(0, 1).map((e, i) => itemMarkup(e, i + 1)).join('')}
  </div>
  ${kind === 'cover' && platform.showWeather !== false ? strip(digest.weather) : ''}
  ${footer(platform, 3, 1)}
</div>
<div id="measure">${measureList}</div>`

  return sheet({ platform, css, body, title: `probe-${key}-${kind}` })
}

export async function measurePlatforms(digest) {
  const dir = path.join(ROOT, 'data/probe')
  await mkdir(dir, { recursive: true })
  const browser = await chromium.launch({ channel: 'chrome' }).catch(async () => chromium.launch({ channel: 'msedge' }))
  const out = {}

  try {
    for (const [key, platform] of Object.entries(PLATFORMS)) {
      const result = { availCover: 0, availList: 0, heights: [] }
      for (const kind of ['cover', 'list']) {
        const file = path.join(dir, `${key}-${kind}.html`)
        await writeFile(file, probeHtml(key, platform, digest, kind), 'utf8')

        const page = await browser.newPage({
          viewport: { width: platform.canvas.width, height: platform.canvas.height },
        })
        await page.goto(pathToFileURL(file).href, { waitUntil: 'load' })
        await page.evaluate(() => document.fonts.ready)

        const r = await page.evaluate(() => {
          const slot = document.querySelector('#slot')
          const box = document.querySelector('#measure')
          box.style.width = `${slot.clientWidth}px`
          const heights = [...box.children].map((el) => Math.round(el.getBoundingClientRect().height))
          return { avail: Math.round(slot.clientHeight), width: slot.clientWidth, heights }
        })

        if (kind === 'cover') result.availCover = r.avail
        else result.availList = r.avail
        if (r.heights.length > result.heights.length) result.heights = r.heights
        await page.close()
      }
      out[key] = result
      console.log(
        `${platform.label.padEnd(4)} 封面可用 ${result.availCover}px · 内页可用 ${result.availList}px · 条目 ${result.heights.length} 条`,
      )
    }
  } finally {
    await browser.close()
  }

  await writeFile(path.join(ROOT, 'data/measure.json'), JSON.stringify(out, null, 2), 'utf8')
  return out
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const digest = JSON.parse(await (await import('node:fs/promises')).readFile(path.join(ROOT, 'data/digest.json'), 'utf8'))
  await measurePlatforms(digest)
}
