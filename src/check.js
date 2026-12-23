// The whole check-up. Takes pixels, gives back findings, each with how sure it is and what makes it doubtful.
import { VIEW_NAMES } from './colour.js'
import { screenFor } from './devices.js'
import { textContrast, textSize } from './measure.js'
import { candidates, findText, looksLikeText } from './text.js'
import { findTwins } from './twins.js'

const MOST_PIXELS = 3.4e6
export const LEVELS = { likely: 0.7, maybe: 0.4, unsure: 0.2 }
export const levelOf = (sure) => (sure >= LEVELS.likely ? 'likely' : sure >= LEVELS.maybe ? 'maybe' : 'unsure')

function half({ data, width, height }) {
  const w = width >> 1, h = height >> 1, out = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
    const p = (y * 2 * width + x * 2) * 4 + c
    out[(y * w + x) * 4 + c] = (data[p] + data[p + 4] + data[p + width * 4] + data[p + width * 4 + 4] + 2) >> 2
  }
  return { data: out, width: w, height: h }
}

const cut = ({ data, width, height }, x, y, w, h) => {
  x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y)); w = Math.min(width - x, Math.ceil(w)); h = Math.min(height - y, Math.ceil(h))
  const out = new Uint8ClampedArray(w * h * 4)
  for (let r = 0; r < h; r++) out.set(data.subarray(((y + r) * width + x) * 4, ((y + r) * width + x + w) * 4), r * w * 4)
  return { x, y, image: { data: out, width: w, height: h } }
}

/** Reads the picture once. What it finds does not depend on the chosen screen, so changing that is instant. */
export function read(image) {
  let scale = 1, small = image
  while (small.width * small.height > MOST_PIXELS) { small = half(small); scale *= 2 }
  const lines = findText(small, 0.2)
  const grow = (b) => ({ x: b.x * scale, y: b.y * scale, w: b.w * scale, h: b.h * scale })
  const texts = lines.map((line) => describe(line, small, scale)).filter(Boolean)
  const twins = findTwins(small, lines.filter((l) => l.text > 0.5)).map((t) => ({ ...t, a: { rgb: t.a.rgb, boxes: t.a.boxes.map(grow) }, b: { rgb: t.b.rgb, boxes: t.b.boxes.map(grow) } }))
  return { width: image.width, height: image.height, texts, twins }
}

function describe(line, image, scale) {
  const c = textContrast(line, image)
  if (!c) return null
  const [low, high] = textSize(line)
  return { x: line.x * scale, y: line.y * scale, w: line.w * scale, h: line.h * scale, text: line.text, size: [low * scale, high * scale], ...c }
}

/** Measures the text inside a box that the person drew. They say that it is text, so there is no doubt about that. */
export function readBox(image, box) {
  const edge = Math.max(8, box.h * 0.3), part = cut(image, box.x - edge, box.y - edge, box.w + 2 * edge, box.h + 2 * edge)
  let scale = 1
  while (part.image.width * part.image.height > MOST_PIXELS) { part.image = half(part.image); scale *= 2 }
  const inside = (l) => {
    const x = l.x * scale + part.x, y = l.y * scale + part.y
    return x > box.x - edge / 2 && y > box.y - edge / 2 && x + l.w * scale < box.x + box.w + edge / 2 && y + l.h * scale < box.y + box.h + edge / 2
  }
  const best = candidates(part.image).filter(inside).map((l) => ({ ...l, text: looksLikeText(l.features) }))
    .sort((a, b) => (0.05 + b.text) * b.w * b.h - (0.05 + a.text) * a.w * a.h)[0]
  const found = best && describe({ ...best, text: 1 }, part.image, scale)
  return found ? { ...found, x: found.x + part.x, y: found.y + part.y, byHand: true } : null
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const meets = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

export function judge(seen, where) {
  const { width, height, texts, twins } = seen, screen = screenFor(where, width, height), found = []
  const tallest = Math.max(0, ...texts.map((t) => t.h))
  for (const t of texts) {
    const doubts = t.text < 0.8 ? ['text'] : []
    const add = (kind, factor, facts, more = []) => {
      const sure = t.text * factor
      if (sure >= LEVELS.unsure) found.push({ kind, boxes: [{ x: t.x, y: t.y, w: t.w, h: t.h }], sure, level: levelOf(sure), facts, doubts: [...doubts, ...more] })
    }
    const [low, high] = t.size, need = screen.smallest
    if (low < need * 0.98) {
      const certain = high < need
      add('size', certain ? 1 : 0.25 + 0.55 * clamp((need - low) / (high - low)), { low, high, need, tiny: high < need * 0.6 }, certain ? [] : ['letters'])
    }
    const large = low >= need * 2, ask = large ? 3 : 4.5
    // Big lettering is often a logo or a title, and those are free to look as they like.
    const title = t.h > height * 0.07 && t.h >= tallest * 0.8, calm = title ? 0.6 : 1, extra = title ? ['title'] : []
    if (t.typical < ask) add('contrast', calm * clamp(0.55 + Math.log(ask / t.typical) * 2.5, 0, 1) * (t.thin ? 0.85 : 1), { ratio: t.typical, ask, ink: t.ink, paper: t.paper, large }, t.thin ? [...extra, 'thin'] : extra)
    else if (t.worst < ask * 0.75) add('patchy', calm * (t.thin ? 0.35 : 0.65) * clamp(0.5 + Math.log(ask / t.worst)), { ratio: t.worst, usual: t.typical, ask, ink: t.ink, paper: t.paper }, [...extra, 'moving'])
    if (t.typical >= ask) {
      const views = VIEW_NAMES.filter((v) => t.seen[v] < ask * 0.93)
      if (views.length) add('blind-text', calm * clamp(0.6 + Math.log(ask / Math.min(...views.map((v) => t.seen[v]))) * 2, 0, 1), { views, ratio: Math.min(...views.map((v) => t.seen[v])), usual: t.typical, ask, ink: t.ink, paper: t.paper }, extra)
    }
    if (screen.safe) {
      const fit = screen.stretched ? 0.7 : 1, shape = screen.stretched ? ['stretched'] : [], s = screen.safe, slack = 2
      if (screen.holes.some((h) => meets(h, t))) add('covered', fit, {}, shape)
      else if (t.x < s.x - slack || t.y < s.y - slack || t.x + t.w > s.x + s.w + slack || t.y + t.h > s.y + s.h + slack) add('edge', 0.65 * fit, {}, shape)
    }
  }
  for (const t of twins) {
    const sure = t.many ? 0.35 : 0.65
    found.push({ kind: 'twins', boxes: [...t.a.boxes, ...t.b.boxes], sure, level: levelOf(sure), facts: { a: t.a.rgb, b: t.b.rgb, views: t.views.map(([v]) => v) }, doubts: t.many ? ['meaning', 'pattern'] : ['meaning'] })
  }
  found.sort((a, b) => b.sure - a.sure)
  return { screen, findings: found }
}
