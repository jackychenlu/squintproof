// Fits how sure to be that something is text, on random made-up screens, then checks that on screens with
// other fonts, backgrounds and objects. Writes src/model.json. Run: node shots/fit.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { random } from './art.js'

const TRAIN = 170, HELD = 40, NODES = 10

async function gather() {
  const { randomShot } = await import('./art.js'), { candidates } = await import('../src/text.js'), { label } = await import('./judge.js')
  for (const [seed, held] of workerData) {
    const shot = randomShot(seed, held)
    const lines = candidates(shot.pixels()).map((l) => ({ x: l.x, y: l.y, w: l.w, h: l.h, parts: l.parts.map(({ x, y, w, h, area }) => ({ x, y, w, h, area })), solid: l.solid, plain: l.plain, sign: l.sign, lab: l.lab, beyond: l.beyond, features: l.features, real: label(l, shot.texts) }))
    parentPort.postMessage({ held, lines })
  }
}

if (!isMainThread) await gather()
else {
  const jobs = [...Array(TRAIN).keys()].map((i) => [1000 + i, false]).concat([...Array(HELD).keys()].map((i) => [9000 + i, true]))
  const rows = { false: [], true: [] }, screens = { false: [], true: [] }, threads = Math.min(4, availableParallelism())
  await Promise.all(Array.from({ length: threads }, (_, t) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % threads === t) }).on('message', (m) => { screens[m.held].push(m.lines); rows[m.held].push(...m.lines.filter((l) => l.real !== null).map((l) => ({ f: l.features, y: l.real }))) }).on('exit', done).on('error', fail)
  })))
  const train = rows.false, names = Object.keys(train[0].f)
  const stats = names.map((k) => { const v = train.map((r) => r.f[k]), m = v.reduce((a, b) => a + b) / v.length; return [m, Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1] })
  const row = (f) => names.map((k, i) => Math.max(-4, Math.min(4, (f[k] - stats[i][0]) / stats[i][1])))
  // Clear cases of "not text" come in tens of thousands. A tenth of them, counted ten times each, says the same.
  const some = train.filter((r, i) => r.y || i % 5 === 0), X = some.map((r) => row(r.f)), y = some.map((r) => r.y), much = some.map((r) => (r.y ? 1 : 5))
  const r = random(7), D = names.length, size = NODES * (D + 2) + 1, w = Float64Array.from({ length: size }, () => r.real(-0.3, 0.3)), m1 = new Float64Array(size), m2 = new Float64Array(size)
  const BATCH = 256, STEPS = 9000
  const forward = (x, hidden) => { let z = w[size - 1]; for (let n = 0; n < NODES; n++) { const o = n * (D + 2); let t = w[o + 1]; for (let i = 0; i < D; i++) t += w[o + 2 + i] * x[i]; hidden[n] = Math.tanh(t); z += w[o] * hidden[n] } return 1 / (1 + Math.exp(-z)) }
  const hidden = new Float64Array(NODES)
  for (let step = 1; step <= STEPS; step++) {
    const g = w.map((v) => 0.0003 * v)
    for (let k = 0; k < BATCH; k++) {
      const j = Math.floor(r.next() * X.length), x = X[j], e = ((forward(x, hidden) - y[j]) * much[j]) / BATCH
      g[size - 1] += e
      for (let n = 0; n < NODES; n++) { const o = n * (D + 2), back = e * w[o] * (1 - hidden[n] ** 2); g[o] += e * hidden[n]; g[o + 1] += back; for (let i = 0; i < D; i++) g[o + 2 + i] += back * x[i] }
    }
    const rate = 0.004 * (1 - step / (STEPS + 1))
    for (let i = 0; i < size; i++) { m1[i] = 0.9 * m1[i] + 0.1 * g[i]; m2[i] = 0.999 * m2[i] + 0.001 * g[i] ** 2; w[i] -= (rate * m1[i]) / (1 - 0.9 ** step) / (Math.sqrt(m2[i] / (1 - 0.999 ** step)) + 1e-8) }
  }
  const say = (f) => forward(row(f), hidden)
  // Second step: of overlapping finds only the best is kept, which changes the odds. Fit those on what is left.
  const { withoutRepeats } = await import('../src/text.js')
  const left = (held) => screens[held].flatMap((lines) => withoutRepeats(lines.map((l) => ({ ...l, text: say(l.features) })).filter((l) => l.text >= 0.15))).filter((l) => l.real !== null).map((l) => ({ z: Math.log(l.text / (1 - l.text)), y: l.real }))
  const kept = left(false)
  let a = 1, b = 0
  for (let step = 0; step < 4000; step++) {
    let ga = 0, gb = 0
    for (const { z, y } of kept) { const e = 1 / (1 + Math.exp(-a * z - b)) - y; ga += e * z; gb += e }
    a -= (0.1 * ga) / kept.length; b -= (0.3 * gb) / kept.length
  }
  const round = (x) => Number(x.toPrecision(4))
  const inputs = names.map((k, i) => [k, ...stats[i].map(round)]), nodes = Array.from({ length: NODES }, (_, n) => [...w.slice(n * (D + 2), (n + 1) * (D + 2))].map(round))
  const list = (rows) => `[\n  ${rows.map((v) => JSON.stringify(v)).join(',\n  ')}\n ]`
  writeFileSync(new URL('../src/model.json', import.meta.url), `{\n "bias": ${round(w[size - 1])},\n "final": ${JSON.stringify([round(a), round(b)])},\n "inputs": ${list(inputs)},\n "nodes": ${list(nodes)}\n}\n`)
  for (const [name, set] of [['screens it was fitted on', kept], ['new screens', left(true)]]) {
    console.log(`${name}: ${set.length} finds, ${set.filter((r) => r.y).length} are text`)
    for (const [lo, hi] of [[0, 0.2], [0.2, 0.4], [0.4, 0.7], [0.7, 0.9], [0.9, 1.01]]) {
      const some = set.filter((r) => { const p = 1 / (1 + Math.exp(-a * r.z - b)); return p >= lo && p < hi })
      console.log(`  said ${lo}-${Math.min(hi, 1)}: ${some.length} finds, ${some.length ? Math.round((100 * some.filter((r) => r.y).length) / some.length) : '-'}% text`)
    }
  }
}
