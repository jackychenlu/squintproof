// Counts right and wrong findings on random screens that the fitting script never saw. Run: node shots/score.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'

const SCREENS = 100, FIRST = 90000
if (!isMainThread) {
  const { randomShot } = await import('./art.js'), { read, levelOf } = await import('../src/check.js'), { label, covered } = await import('./judge.js')
  const { contrast } = await import('../src/colour.js')
  for (const seed of workerData) {
    const shot = randomShot(seed, true), start = performance.now(), seen = read(shot.pixels()), time = performance.now() - start
    const hits = seen.texts.map((t) => ({ level: levelOf(t.text), right: label(t, shot.texts) }))
    const texts = shot.texts.map((t) => {
      const mine = seen.texts.filter((l) => label(l, [t]) === 1)
      const best = mine.sort((a, b) => b.w - a.w)[0]
      return { h: t.h, body: t.body, found: covered(t, mine), sizeOk: best && t.body >= best.size[0] - 1.5 && t.body <= best.size[1] + 1.5, size: best?.size }
    })
    parentPort.postMessage({ seed, hits, texts, time, mega: (shot.w * shot.h) / 1e6 })
  }
} else {
  const seeds = [...Array(SCREENS).keys()].map((i) => FIRST + i), threads = Math.min(4, availableParallelism()), all = []
  await Promise.all(Array.from({ length: threads }, (_, t) => new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: seeds.filter((_, i) => i % threads === t) }).on('message', (m) => all.push(m)).on('exit', done).on('error', fail))))
  const hits = all.flatMap((a) => a.hits).filter((h) => h.right !== null), texts = all.flatMap((a) => a.texts)
  for (const level of ['likely', 'maybe', 'unsure']) { const p = hits.filter((h) => h.level === level); console.log(`"${level}" text: ${p.length}, really text: ${p.filter((h) => h.right).length} (${Math.round((100 * p.filter((h) => h.right).length) / p.length)}%)`) }
  for (const [a, b] of [[0, 10], [10, 16], [16, 30], [30, 999]]) { const p = texts.filter((t) => t.h >= a && t.h < b); console.log(`drawn text ${a}-${b} px: ${p.length}, found ${p.filter((t) => t.found > 0.5).length}`) }
  const sized = texts.filter((t) => t.size); console.log(`true size inside the measured range: ${sized.filter((t) => t.sizeOk).length} of ${sized.length}`)
  console.log('seconds per million pixels', (all.reduce((t, a) => t + a.time, 0) / all.reduce((t, a) => t + a.mega, 0) / 1000).toFixed(2))
  if (process.argv.includes('--sizes')) console.log(sized.filter((t) => !t.sizeOk).slice(0, 25).map((t) => `${t.h} ${t.body.toFixed(0)} ${t.size.map((v) => v.toFixed(0))}`).join(' | '))
}
