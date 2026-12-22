import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright'

// DEMO_URL=…/macomisyon node scripts/measure-jarry-navigation.mjs before 3
// Works on a production build. Keep the same host, Chromium and GPU for both runs.
const url = process.env.DEMO_URL || 'http://127.0.0.1:3096/macomisyon'
const output = '.impeccable/review/jarry-performance/' + (process.argv[2] || 'run')
const rounds = Number(process.argv[3] || 3)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
const viewport = { width: 390, height: 844 }
const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2.75, reducedMotion: 'reduce' })
const session = await page.context().newCDPSession(page)
const errors = []
page.on('pageerror', error => errors.push(error.message))
const quantile = (values, p = .5) => {
  assert.ok(values.length, 'Pas de mesures')
  return +[...values].sort((a, b) => a - b)[Math.ceil(values.length * p) - 1].toFixed(2)
}

// Time only callbacks actually drawing the map. Count draw calls separately so
// instrumenting every WebGL draw doesn't distort the CPU-throttled timings.
function installProbe() {
  const gl = WebGL2RenderingContext.prototype
  const clear = gl.clear
  let frame
  gl.clear = function (...args) {
    if (frame && this.canvas.hasAttribute('data-jarry-canvas')) frame.drawn = true
    return clear.apply(this, args)
  }
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = callback => raf(time => {
    const run = window.sample
    if (!run) return callback(time)
    frame = { time, start: performance.now(), calls: 0, triangles: 0 }
    callback(time)
    if (frame.drawn) run.frames.push({ ...frame, end: performance.now() })
    frame = null
  })
  window.addEventListener('pointermove', e => {
    if (window.sample && e.pointerType === 'touch') window.sample.moves.push({ time: e.timeStamp, received: performance.now() })
  }, true)
  window.countDraws = () => {
    for (const [name, count, instances] of [['drawArrays', 2], ['drawElements', 1], ['drawArraysInstanced', 2, 3], ['drawElementsInstanced', 1, 4]]) {
      const draw = gl[name]
      gl[name] = function (...args) {
        if (frame && args[0] === this.TRIANGLES && this.canvas.hasAttribute('data-jarry-canvas')) {
          frame.calls++
          frame.triangles += args[count] * (instances ? args[instances] : 1) / 3
        }
        return draw.apply(this, args)
      }
    }
  }
}

async function setZoom(steps) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  await page.evaluate(n => {
    document.querySelector('[aria-label="Recentrer la carte"]').click()
    for (let i = 0; i < n; i++) document.querySelector('[aria-label="Zoomer"]').click()
  }, steps)
  await wait(450)
}

async function gesture(kind, steps, count) {
  await setZoom(steps)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await wait(450)
  const position = () => page.locator('[data-project="quilivreou"].jarry-marker').evaluate(marker => {
    const rect = marker.getBoundingClientRect()
    return [rect.x, rect.y]
  })
  const before = await position()
  const touch = (type, points) => session.send('Input.dispatchTouchEvent', {
    type, timestamp: Date.now() / 1000, touchPoints: points.map(([x, y], i) => ({ id: i + 1, x, y, force: 1, radiusX: 2, radiusY: 2 })),
  })
  const points = t => kind === 'pan' ? [[140 + 80 * t, 450 + 64 * t]] : [[136 - 36 * t, 450], [254 + 36 * t, 450]]
  await touch('touchStart', points(0))
  await wait(100)
  await page.evaluate(() => { window.sample = { moves: [], frames: [] } })
  const start = performance.now()
  const pending = []
  // Dispatch at 120 Hz independently of the page's rendering rate.
  const stepsCount = count ? 48 : 180
  for (let i = 1; i <= stepsCount; i++) {
    await wait(Math.max(0, start + i * 1000 / 120 - performance.now()))
    pending.push(touch('touchMove', points(i / stepsCount)))
  }
  await Promise.all(pending)
  await wait(150)
  const { moves, frames } = await page.evaluate(() => {
    const sample = window.sample
    window.sample = null
    return sample
  })
  await touch('touchEnd', [])
  const after = await position()
  assert.ok(moves.length > 1 && frames.length > 1, 'Geste non mesuré')
  // Count each refreshed view only once, even if a background animation
  // rendered again without receiving another position.
  let next = 0
  const active = frames.filter(f => {
    if (next === moves.length || f.start < moves[next].received) return false
    while (next < moves.length && moves[next].received <= f.start) next++
    return true
  })
  assert.ok(active.length >= 2 && Math.hypot(...after.map((v, i) => v - before[i])) > 1, 'La carte doit bouger')
  return {
    kind, zoom: +(1.2 ** steps).toFixed(2), frames: active, moves,
    delta: after.map((v, i) => +(v - before[i]).toFixed(2)),
    // First move to end of the first map render, not physical display latency.
    latency: active[0].end - moves[0].time,
    intervals: active.slice(1).map((f, i) => f.time - active[i].time),
  }
}

try {
  await page.addInitScript(installProbe)
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Explorer la carte', exact: true }).click()
  await page.locator('[data-jarry-canvas]').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const gpu = await page.locator('[data-jarry-canvas]').evaluate(canvas => {
    const gl = canvas.getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
  })
  console.log(browser.version(), gpu)
  const zooms = [0, 8, 17] // 1×, 4.30×, 22.19×
  for (const steps of zooms) {
    await setZoom(steps)
    await page.screenshot({ path: output + '/zoom-' + steps + '.png' })
  }
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const measurements = [], summary = []
  for (let round = 0; round <= rounds; round++) {
    const count = round === rounds
    if (count) await page.evaluate(() => window.countDraws())
    for (const steps of zooms) for (const kind of ['pan', 'pinch']) {
      const run = await gesture(kind, steps, count)
      if (!count) {
        measurements.push(run)
        continue
      }
      const samples = measurements.filter(sample => sample.kind === kind && sample.zoom === run.zoom)
      const times = samples.flatMap(s => s.intervals)
      const row = {
        kind, zoom: run.zoom, n: times.length, p50: quantile(times), p95: quantile(times, .95),
        first: quantile(samples.map(s => s.latency)), input: quantile(samples.map(s => s.moves[0].received - s.moves[0].time)),
        cpu: quantile(samples.flatMap(s => s.frames.map(f => f.end - f.start))),
        calls: quantile(run.frames.map(f => f.calls)), triangles: quantile(run.frames.map(f => f.triangles)), delta: samples[0].delta,
      }
      assert.ok(row.calls > 0 && row.triangles > 0)
      summary.push(row)
      console.log(row)
    }
  }
  assert.deepEqual(errors, [])
  await writeFile(output + '/report.json', JSON.stringify({ gpu, browser: browser.version(), summary, measurements }))
} finally {
  await browser.close()
}
