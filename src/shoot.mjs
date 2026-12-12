import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const CHANNELS = ['chrome', 'msedge']

async function launch() {
  let lastError
  for (const channel of CHANNELS) {
    try {
      return await chromium.launch({ channel, args: ['--font-render-hinting=none', '--disable-lcd-text'] })
    } catch (error) {
      lastError = error
    }
  }
  throw new Error(`no local Chrome/Edge found: ${lastError?.message || 'unknown'}`)
}

export async function shoot(jobs, options = {}) {
  const { scale = 1, verbose = false } = options
  const browser = await launch()
  const results = []
  try {
    for (const job of jobs) {
      const page = await browser.newPage({
        viewport: { width: job.width || 1080, height: job.height || 1440 },
        deviceScaleFactor: scale,
      })
      await page.goto(pathToFileURL(job.file).href, { waitUntil: 'load' })
      await page.evaluate(() => document.fonts.ready)
      await page
        .evaluate(() =>
          Promise.all(
            Array.from(document.images)
              .filter((img) => !img.complete)
              .map((img) => new Promise((resolve) => {
                img.onload = resolve
                img.onerror = resolve
                setTimeout(resolve, 8000)
              })),
          ),
        )
        .catch(() => {})
      await page.waitForTimeout(job.wait ?? 400)
      const target = job.select ? page.locator(job.select).first() : null
      await mkdir(path.dirname(job.out), { recursive: true })
      if (target && (await target.count())) {
        await target.screenshot({ path: job.out })
      } else {
        await page.screenshot({ path: job.out })
      }
      if (verbose) {
        const size = await page.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight])
        results.push({ out: job.out, size })
      }
      await page.close()
    }
  } finally {
    await browser.close()
  }
  return results
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isMain) {
  const [file, ...rest] = process.argv.slice(2)
  if (!file) {
    console.error('usage: node src/shoot.mjs <file.html> [--out path.png] [--width 1080] [--height 1440] [--scale 1]')
    process.exit(1)
  }
  const get = (name, fallback) => {
    const at = rest.indexOf(`--${name}`)
    return at === -1 ? fallback : rest[at + 1]
  }
  const out = get('out', path.join('output', `${path.basename(file, '.html')}.png`))
  await shoot(
    [{ file: path.resolve(file), out: path.resolve(out), width: Number(get('width', 1080)), height: Number(get('height', 1440)), select: get('select', '') }],
    { scale: Number(get('scale', 1)), verbose: true },
  )
  console.log(`shot → ${out}`)
}
