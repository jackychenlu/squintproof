// Several screenshots: what counts as the same problem, and the report.
import { createCanvas } from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { judge, read } from '../src/check.js'
import { drawMarks, elsewhere, reportPage, sameFinding } from '../src/shots.js'
import { WORDS } from '../src/words.js'
import { picture } from './pictures.js'

const size = { width: 1280, height: 720 }
const faint = (x, y, w = 100, ink = [90, 90, 90], kind = 'contrast') => ({ kind, level: 'likely', boxes: [{ x, y, w, h: 20 }], doubts: [], facts: { ratio: 2, ask: 4.5, ink, paper: [60, 60, 60] } })

test('a problem is the same when kind, place and colour agree', () => {
  assert.ok(sameFinding(faint(20, 20), size, faint(24, 21, 110), size))
  assert.ok(!sameFinding(faint(20, 20), size, faint(20, 45), size), 'the next line')
  assert.ok(!sameFinding(faint(20, 20), size, faint(20, 20, 300), size), 'a much longer text')
  assert.ok(!sameFinding(faint(20, 20), size, faint(20, 20, 100, [200, 40, 40]), size), 'another colour')
  assert.ok(!sameFinding(faint(20, 20), size, faint(20, 20, 100, [90, 90, 90], 'size'), size), 'another kind')
  assert.ok(!sameFinding(faint(20, 20), size, faint(20, 20), { width: 1920, height: 1080 }), 'another size of picture')
  const gems = (a, b, x) => ({ kind: 'twins', boxes: [{ x, y: 0, w: 9, h: 9 }], facts: { a, b } })
  assert.ok(sameFinding(gems([255, 0, 0], [0, 160, 0], 5), size, gems([0, 165, 0], [250, 5, 0], 600), size), 'gems move about')
})

test('it finds the same problem on the other screenshots', () => {
  const shot = (...findings) => ({ seen: size, findings }), a = shot(faint(20, 20), faint(500, 300)), b = shot(faint(20, 20)), c = shot()
  assert.deepEqual(elsewhere(a.findings[0], a, [a, b, c]), [b])
  assert.deepEqual(elsewhere(a.findings[1], a, [a, b, c]), [])
})

test('the report says everything in both languages, and treats names as text', async () => {
  const seen = read(await picture('demo')), { findings } = judge(seen, 'pc')
  for (const lang of ['en', 'zh']) {
    const w = WORDS[lang]
    const html = reportPage([{ name: '<img src=x onerror=alert(1)>.png', src: 'data:,', findings }, { name: 'menu.png', src: 'data:,', findings: [] }], { w, lang, where: w.pc, date: 'today' })
    assert.ok(!html.includes('<img src=x'))
    assert.ok(html.includes(w.total(1, 2)) && html.includes(w.count(0)))
    for (const f of findings) assert.ok(html.includes(w.kinds[f.kind](f.facts)[0].replaceAll("'", '&#39;')))
    assert.doesNotMatch(html, /undefined|NaN|\[object/)
  }
})

test('the numbered boxes stay on the picture', () => {
  const c = createCanvas(200, 100), pen = c.getContext('2d')
  pen.fillStyle = '#888'; pen.fillRect(0, 0, 200, 100)
  drawMarks(pen, [{ level: 'likely', boxes: [{ x: 0, y: 0, w: 100, h: 40 }] }], 1)
  const { data } = pen.getImageData(0, 0, 14, 14)
  assert.ok(data.some((v) => v === 255), 'the number is there, although the box is in the corner')
})
