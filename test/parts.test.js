import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Shot } from '../shots/art.js'
import { judge, read, readBox } from '../src/check.js'
import { contrast, contrastSeen, distance, distanceSeen, repaint } from '../src/colour.js'
import { PHONES, screenFor } from '../src/devices.js'
import { picture } from './pictures.js'

const near = (a, b, by = 0.05) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`)

test('contrast follows WCAG', () => {
  near(contrast([0, 0, 0], [255, 255, 255]), 21)
  near(contrast([118, 118, 118], [255, 255, 255]), 4.54, 0.01)
  near(contrast([255, 0, 0], [255, 255, 255]), 4.0, 0.01)
})

test('colour-blind views keep greys and move the right colours together', () => {
  for (const v of ['protan', 'deutan', 'tritan']) {
    const grey = repaint(v, Uint8ClampedArray.from([120, 120, 120, 255]))
    for (const c of grey.slice(0, 3)) near(c, 120, 1)
  }
  const red = [200, 69, 47], olive = [127, 122, 22]
  assert.ok(distance(red, olive) > 0.12)
  assert.ok(distanceSeen('deutan', red, olive) < 0.055)
  assert.ok(distanceSeen('tritan', red, olive) > 0.1)
  assert.ok(contrastSeen('protan', [224, 20, 20], [0, 0, 0]) < contrast([224, 20, 20], [0, 0, 0]) * 0.7)
})

test('the smallest good size follows the Xbox guideline', () => {
  near(screenFor('tv', 1920, 1080).smallest, 26); near(screenFor('tv', 3840, 2160).smallest, 52)
  near(screenFor('pc', 1920, 1080).smallest, 18); near(screenFor('pc', 1280, 720).smallest, 12)
  near(screenFor('iphone-17', 1206, 2622).smallest, 82.8, 0.1) // 18 px for every 100 of its 460 dots per inch
})

test('the camera cut-out turns with the phone', () => {
  const up = screenFor('iphone-17', 1206, 2622), side = screenFor('iphone-17', 2622, 1206)
  assert.equal(up.holes.length, 1); assert.equal(side.holes.length, 2)
  near(up.holes[0].x + up.holes[0].w / 2, 603, 1); near(side.holes[0].y + side.holes[0].h / 2, 603, 1)
  near(up.safe.y, 186, 1); near(side.safe.x, 186, 1); near(side.safe.w, 2622 - 372, 1)
  assert.equal(up.stretched, false); assert.equal(screenFor('iphone-17', 1080, 1920).stretched, true)
  assert.equal(screenFor('phone-plain', 750, 1334).safe, null)
  for (const [k, p] of Object.entries(PHONES)) { const s = screenFor(k, p.size[0] * p.scale, p.size[1] * p.scale); assert.equal(s.stretched, false, k) }
})

test('text under the camera is found when the phone lies on its side', () => {
  const s = new Shot(1311, 603)
  s.rect(0, 0, 1311, 603, '#20304a')
  s.write('Pause', 20, 320, 50, '"Rubik Bold"', '#ffffff'); s.write('Attack', 1000, 320, 50, '"Rubik Bold"', '#ffffff')
  const { findings } = judge(read(s.pixels()), 'iphone-17')
  assert.deepEqual(findings.filter((f) => f.kind === 'covered').map((f) => f.boxes[0].x < 100), [true])
})

test('an outline or a panel saves text on a busy background', () => {
  const draw = (style) => {
    const s = new Shot(800, 720) // tall enough that the words do not count as a title
    for (let i = 0; i < 40; i++) s.rect(i * 20, 0, 20, 720, i % 2 ? '#f0f0f0' : '#d0d8e0')
    if (style === 'panel') s.rect(80, 90, 640, 100, '#101820')
    s.write('Hold to climb', 110, 160, 60, '"Rubik Bold"', '#ffffff', style === 'outline' ? { outline: '#101010', outlineWidth: 5 } : {})
    return judge(read(s.pixels()), 'pc').findings.filter((f) => ['contrast', 'patchy'].includes(f.kind) && f.level !== 'unsure').map((f) => f.kind)
  }
  assert.deepEqual(draw('plain'), ['contrast']); assert.deepEqual(draw('panel'), []); assert.deepEqual(draw('outline'), [])
})

test('text that is half on a bright patch is reported as hard to read in places', () => {
  const s = new Shot(900, 300)
  s.rect(0, 0, 900, 300, '#13202e'); s.rect(470, 0, 170, 300, '#e9eef2')
  s.write('Defend the northern gate', 60, 170, 52, '"Rubik Bold"', '#ffffff')
  const kinds = judge(read(s.pixels()), 'pc').findings.map((f) => f.kind)
  assert.ok(kinds.includes('patchy') || kinds.includes('contrast'), kinds.join())
})

test('a box drawn by hand measures the text inside it, and only text', async () => {
  const image = await picture('shooter-good')
  const text = readBox(image, { x: 1480, y: 955, w: 270, h: 75 })
  assert.ok(text.byHand && text.text === 1)
  near(text.x, 1500, 4); near(text.w, 224, 8); near(text.typical, 19.4, 0.5)
  assert.equal(readBox(image, { x: 600, y: 850, w: 200, h: 60 })?.w > 100, false)
  assert.equal(readBox({ data: new Uint8ClampedArray(400 * 200 * 4).fill(255), width: 400, height: 200 }, { x: 50, y: 50, w: 200, h: 60 }), null)
})

test('odd pictures do not break it', () => {
  for (const [w, h] of [[1, 1], [3, 900], [900, 2], [64, 64]]) {
    const { findings } = judge(read({ data: new Uint8ClampedArray(w * h * 4).fill(90), width: w, height: h }), 'iphone-17')
    assert.deepEqual(findings, [])
  }
})

test('a 4K screenshot is measured at its own size', () => {
  const s = new Shot(3840, 2160)
  s.rect(0, 0, 3840, 2160, '#182030'); s.write('Tiny words on a big screen', 400, 900, 26, '"Rubik"', '#ffffff')
  const { findings } = judge(read(s.pixels()), 'pc'), size = findings.find((f) => f.kind === 'size')
  assert.equal(size.level, 'likely'); near(size.facts.need, 36); near(size.boxes[0].x, s.texts[0].x, 6); assert.ok(size.facts.low <= s.texts[0].body + 2 && size.facts.high >= s.texts[0].body - 2)
})
