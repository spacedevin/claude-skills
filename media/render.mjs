#!/usr/bin/env node
// Renders the README videos from media/stage.html, frame by frame on a virtual clock (the PopCraft docs-recorder
// approach): each frame is render(t) for an exact t, so the same script always gives the same video.
//
//   node media/render.mjs                  # every scene
//   node media/render.mjs popcraft tish    # some scenes
//   node media/render.mjs --still          # one PNG per scene (quick look; --at=<ms> picks the moment)
//
// Needs puppeteer (PUPPETEER_MODULE=/path/to/node_modules/puppeteer, or `npm i puppeteer` here), ffmpeg and img2webp (brew install webp).
// Writes assets/videos/<scene>.mp4 (H.264, 1920×1080, faststart), <scene>.webp (animated, for the README) and
// <scene>.jpg (poster).
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(HERE, '../assets/videos')
const SCENES = ['hero', 'popcraft', 'hypery-generate', 'hypery', 'dune', 'nihmbus', 'tish']
const args = process.argv.slice(2)
const STILL = args.includes('--still')
const AT = Number((args.find(a => a.startsWith('--at=')) || '').slice(5)) || 0
const pick = args.filter(a => !a.startsWith('--'))
const scenes = pick.length ? pick : SCENES
const FPS = Number(process.env.FPS || 30)

const require = createRequire(import.meta.url)
const puppeteer = require(process.env.PUPPETEER_MODULE || 'puppeteer')
const demo = existsSync(join(HERE, 'tish-demo.json')) ? readFileSync(join(HERE, 'tish-demo.json'), 'utf8') : '{}'

mkdirSync(OUT, { recursive: true })
const browser = await puppeteer.launch({ headless: true, args: ['--force-color-profile=srgb', '--font-render-hinting=none'] })
try {
  for (const scene of scenes) {
    const page = await browser.newPage()
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1.5 })
    await page.evaluateOnNewDocument(`window.TISH_DEMO = ${demo}`)
    await page.goto(pathToFileURL(join(HERE, 'stage.html')).href + `?scene=${encodeURIComponent(scene)}`, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    const dur = await page.evaluate(() => window.DURATION)
    if (STILL) {
      await page.evaluate(t => window.render(t), AT || dur * 0.82)
      await page.screenshot({ path: join(OUT, `${scene}.still.png`) })
      console.log(`${scene}: still`)
      await page.close()
      continue
    }
    const frames = join(tmpdir(), `claude-skills-frames-${scene}`)
    rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true })
    const n = Math.round(dur / 1000 * FPS)
    for (let i = 0; i < n; i++) {
      await page.evaluate(t => window.render(t), i * 1000 / FPS)
      await page.screenshot({ path: join(frames, `f${String(i).padStart(5, '0')}.png`) })
      if (i % 60 === 0) process.stdout.write(`\r${scene}: ${i}/${n}`)
    }
    process.stdout.write(`\r${scene}: ${n}/${n} frames\n`)
    const pattern = join(frames, 'f%05d.png')
    const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' })
    ff('-framerate', String(FPS), '-i', pattern, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(OUT, `${scene}.mp4`))
    // README preview: animated WebP, 960 px wide, 15 fps, loops forever
    // (ffmpeg builds often lack libwebp, so ffmpeg only downscales and libwebp's img2webp assembles the animation)
    const small = join(frames, 'small'); mkdirSync(small)
    ff('-framerate', String(FPS), '-i', pattern, '-vf', 'fps=15,scale=960:-1:flags=lanczos', join(small, 's%05d.png'))
    const smallFrames = readdirSync(small).sort().map(f => join(small, f))
    execFileSync('img2webp', ['-loop', '0', '-lossy', '-q', '70', '-m', '4', '-d', String(Math.round(1000 / 15)), ...smallFrames, '-o', join(OUT, `${scene}.webp`)], { stdio: ['ignore', 'ignore', 'inherit'] })
    // poster: a late, busy frame
    ff('-i', join(frames, `f${String(Math.floor(n * 0.82)).padStart(5, '0')}.png`), '-vf', 'scale=1280:-1', '-q:v', '3', join(OUT, `${scene}.jpg`))
    rmSync(frames, { recursive: true, force: true })
    const mb = f => (statSync(join(OUT, f)).size / 1e6).toFixed(1) + ' MB'
    console.log(`  ${scene}.mp4 ${mb(scene + '.mp4')} · ${scene}.webp ${mb(scene + '.webp')}`)
    await page.close()
  }
} finally {
  await browser.close()
}
