import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { rootDir } from './lib/http.mjs'
import { PLATFORMS } from './lib/platforms.mjs'

const ROOT = rootDir()

/** 检查所有平台的 HTML 是否溢出画布，并报告内容利用率 */
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' }).catch(async () => chromium.launch({ channel: 'msedge' }))
  let bad = 0
  for (const [key, platform] of Object.entries(PLATFORMS)) {
    const dir = path.join(ROOT, 'platform-demos', key)
    let files = []
    try {
      files = (await readdir(dir)).filter((f) => f.endsWith('.html'))
    } catch {
      continue
    }
    files.sort()
    const page = await browser.newPage({
      viewport: { width: platform.canvas.width, height: platform.canvas.height },
    })
    for (const file of files) {
      await page.goto(pathToFileURL(path.join(dir, file)).href, { waitUntil: 'load' })
      await page.evaluate(() => document.fonts.ready)
      const r = await page.evaluate(() => {
        const el = document.querySelector('.page')
        const box = el.getBoundingClientRect()
        // 任何越出画布的子孙元素
        const over = []
        for (const node of el.querySelectorAll('*')) {
          const b = node.getBoundingClientRect()
          if (b.bottom > box.bottom + 1 || b.right > box.right + 1) {
            over.push(`${node.tagName}.${node.className}`.slice(0, 40))
          }
        }
        // 条目区：真实内容高 vs 可用高
        const items = document.querySelector('.items')
        let contentH = 0
        let avail = 0
        if (items) {
          const style = getComputedStyle(items)
          const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
          contentH =
            [...items.children].reduce((sum, child) => sum + child.getBoundingClientRect().height, 0) + pad
          avail = items.clientHeight
        }
        return { scroll: el.scrollHeight, box: box.height, over: over.slice(0, 3), contentH, avail }
      })
      const overflow = r.scroll - r.box
      const squeeze = Math.round(r.contentH - r.avail)
      const fill = r.avail > 0 ? Math.round((r.contentH / r.avail) * 100) : 100
      const flag = overflow > 1 ? `越界 +${Math.round(overflow)}px` : squeeze > 2 ? `挤压 ${squeeze}px` : 'ok'
      if (overflow > 1 || squeeze > 2) bad += 1
      console.log(
        `${key.padEnd(7)} ${file.padEnd(10)} ${String(platform.canvas.width)}x${platform.canvas.height}`.padEnd(34) +
          `${flag.padEnd(16)} 内容占 ${String(fill).padStart(3)}%` +
          (r.over.length ? ` | ${r.over.join(', ')}` : ''),
      )
    }
    await page.close()
  }
  await browser.close()
  console.log(bad ? `\n${bad} 页溢出，需要收排版` : '\n全部页面在画布内')
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
