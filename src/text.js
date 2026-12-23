// Turns stand-out patches into lines of text, and says how much each line looks like text.
import { apart, linear, oklab } from './colour.js'
import { findRegions } from './regions.js'
import model from './model.json' with { type: 'json' }

const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[(s.length >> 1) - 1] + s[s.length >> 1]) / 2 }
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length
const spread = (list) => { const m = mean(list); return Math.sqrt(mean(list.map((v) => (v - m) ** 2))) }
const boxOf = (parts) => {
  const x = Math.min(...parts.map((r) => r.x)), y = Math.min(...parts.map((r) => r.y))
  return { x, y, w: Math.max(...parts.map((r) => r.x + r.w)) - x, h: Math.max(...parts.map((r) => r.y + r.h)) - y }
}

/** Brightness, plus red-green and blue-yellow for text that only differs in colour. */
export function channels(rgba, w, h) {
  const bright = new Uint8Array(w * h), red = new Uint8Array(w * h), blue = new Uint8Array(w * h)
  for (let i = 0, p = 0; i < w * h; i++, p += 4) {
    const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2]
    bright[i] = (r * 299 + g * 587 + b * 114) / 1000
    red[i] = 128 + (r - g) / 2
    blue[i] = 128 + (b - (r + g) / 2) / 2
  }
  return [bright, red, blue]
}

const couldBeLetter = (r) => r.h >= 5 && r.area / (r.w * r.h) > 0.08 && r.thickest <= Math.max(3, r.h * 0.75) && r.w <= r.h * 14

function belongTogether(a, b) {
  const tall = Math.max(a.h, b.h), short = Math.min(a.h, b.h)
  if (short < tall * 0.4) return false
  if (Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) < short * 0.6) return false
  const gap = b.x - (a.x + a.w)
  if (gap > tall * 1.1 || gap < -0.35 * Math.min(a.w, b.w)) return false
  const s1 = a.stroke, s2 = b.stroke
  if (Math.max(s1, s2) > Math.min(s1, s2) * 2 + 1) return false
  return apart(a.lab, b.lab) < 0.12
}

function group(parts) {
  parts.sort((a, b) => a.x - b.x)
  const root = parts.map((_, i) => i)
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }
  const widest = Math.max(0, ...parts.map((r) => r.h)) * 1.1
  for (let i = 0; i < parts.length; i++) {
    const a = parts[i], reach = a.x + a.w + Math.min(widest, a.h * 2.75)
    for (let j = i + 1; j < parts.length && parts[j].x <= reach; j++) if (find(i) !== find(j) && belongTogether(a, parts[j])) root[find(j)] = find(i)
  }
  const lines = new Map()
  parts.forEach((r, i) => { const k = find(i); lines.has(k) ? lines.get(k).push(r) : lines.set(k, [r]) })
  return [...lines.values()]
}

const SMALL = 10
function thumbnail(r) {
  const t = new Float32Array(SMALL * SMALL)
  for (let y = 0; y < SMALL; y++) for (let x = 0; x < SMALL; x++) {
    t[y * SMALL + x] = r.mask[Math.floor(((y + 0.5) * r.h) / SMALL) * r.w + Math.floor(((x + 0.5) * r.w) / SMALL)]
  }
  return t
}
/** How different two shapes are, or their mirror images, so that a row of arrows counts as one kind of thing. */
function unlike(a, b) {
  let same = 0, mirrored = 0
  for (let y = 0; y < SMALL; y++) for (let x = 0; x < SMALL; x++) {
    const v = a[y * SMALL + x]
    if (v !== b[y * SMALL + x]) same++
    if (v !== b[y * SMALL + SMALL - 1 - x]) mirrored++
  }
  return Math.min(same, mirrored) / a.length
}

/** 1 when a long patch repeats itself like a fence or a ladder, near 0 when it does not. */
function repeats(r) {
  if (r.w < r.h * 2) return 0
  const ink = new Float32Array(r.w)
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) ink[x] += r.mask[y * r.w + x]
  const m = mean([...ink])
  for (let x = 0; x < r.w; x++) ink[x] -= m
  let most = 0, all = 0
  for (const v of ink) all += v * v
  for (let lag = Math.max(3, Math.round(r.h * 0.25)); lag < Math.min(r.h * 2, r.w / 2); lag++) {
    let t = 0
    for (let x = lag; x < r.w; x++) t += ink[x] * ink[x - lag]
    most = Math.max(most, (t / (r.w - lag)) * r.w)
  }
  return all ? Math.min(1, most / all) : 1
}

/** Numbers that separate writing from rows of bricks, hearts and grass. */
export function features(parts, box, screenHeight) {
  const n = parts.length
  const letters = parts.reduce((t, r) => t + Math.max(1, Math.round(r.w / (0.9 * r.h))), 0)
  const small = parts.slice(0, 40).map((r) => Object.assign(thumbnail(r), { shape: r.w / r.h }))
  const kinds = []
  for (const t of small) if (!kinds.some((k) => unlike(k, t) < 0.14 && Math.abs(Math.log(k.shape / t.shape)) < 0.25)) kinds.push(t)
  const heights = parts.map((r) => r.h), H = box.h
  const offTop = parts.map((r) => (r.y - box.y) / H), offBottom = parts.map((r) => (box.y + box.h - r.y - r.h) / H)
  const middle = [0, 1, 2].map((c) => median(parts.map((r) => r.lab[c])))
  const detail = parts.map((r) => Math.log((r.w * r.h) / (r.stroke * r.stroke)))
  return {
    letters: Math.min(3.5, Math.log(letters)),
    alone: n === 1 ? 1 : 0,
    pair: n === 2 ? 1 : 0,
    widest: Math.min(3, Math.log(Math.max(1, ...parts.map((r) => r.w / r.h)))),
    kinds: kinds.length / small.length,
    manyKinds: Math.min(2.5, Math.log(kinds.length)),
    path: Math.log(parts.reduce((t, r) => t + r.area / r.stroke, 0) / parts.reduce((t, r) => t + r.w, 0)), // how far a pen would travel
    repeats: Math.max(...parts.map(repeats)),
    align: Math.min(0.5, Math.min(spread(offTop), spread(offBottom))),
    baseline: mean(offBottom.map((v) => (v < 0.08 ? 1 : 0))),
    uneven: Math.min(1, spread(heights) / mean(heights)),
    strokes: Math.min(1, spread(parts.map((r) => r.stroke)) / mean(parts.map((r) => r.stroke))),
    weight: Math.min(1, mean(parts.map((r) => r.stroke)) / H),
    blobs: Math.min(3, mean(parts.map((r) => r.thickest / r.stroke))),
    detail: mean(detail),
    detail2: mean(detail) ** 2 / 10,
    filled: mean(parts.map((r) => r.area / (r.w * r.h))),
    colours: Math.min(0.1, mean(parts.map((r) => apart(r.lab, middle)))) * 10,
    standsOut: Math.min(0.6, median(parts.map((r) => r.step))),
    weakest: Math.min(0.4, Math.min(...parts.map((r) => r.step))),
    rough: Math.min(1, mean(parts.map((r) => r.roughIn / (20 + 441 * r.step)))),
    roughOut: Math.min(1.5, mean(parts.map((r) => r.roughOut / (20 + 441 * r.step)))),
    blur: mean(parts.map((r) => r.growth)),
    size: Math.log(H / screenHeight),
    tiny: H < 9 ? 1 : 0,
    gaps: n > 2 ? Math.min(1.5, spread(parts.slice(1).map((r, i) => r.x - parts[i].x - parts[i].w)) / H) : 0,
  }
}

/** A very small neural network, fitted by shots/fit.mjs. */
export function looksLikeText(f) {
  const x = model.inputs.map(([k, mean, sd]) => Math.max(-4, Math.min(4, (f[k] - mean) / sd)))
  let z = model.bias
  for (const [out, bias, ...w] of model.nodes) z += out * Math.tanh(w.reduce((t, v, i) => t + v * x[i], bias))
  return 1 / (1 + Math.exp(-z))
}
/** Only the best of several overlapping finds is kept, so what is left needs its own scale from score to chance. */
export function chance(text) {
  const z = Math.log(Math.max(text, 1e-6) / Math.max(1 - text, 1e-6)), [a, b] = model.final
  return 1 / (1 + Math.exp(-a * z - b))
}

const middleLab = (labs) => [0, 1, 2].map((c) => median(labs.map((l) => l[c])))
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

const area = (b) => b.w * b.h
// Brightness comes first. In the colour channels a letter and its outline can melt together.
const worth = (l) => l.text * area(l) ** 0.25 * (l.plain ? 1 : 0.8)
/** Of two overlapping finds, is the first the real text? */
function wins(a, b) {
  const [inner, outer] = area(a) < area(b) ? [a, b] : [b, a]
  if (a.sign !== b.sign && apart(a.lab, b.lab) > 0.07 && inner.text > 0.5 && overlap(a, b) > 0.8 * area(inner) && inner.w > outer.w * 0.25) {
    if (outer.solid) return a === inner // a panel with letters on it
    if (overlap(a, b) > 0.93 * area(inner) && area(inner) > 0.75 * area(outer)) return a === inner // letters inside their own outline
    // An outline around letters, or the holes in letters? Holes have the colour of what lies outside.
    if (area(inner) < 0.75 * area(outer) && apart(inner.lab, outer.beyond) > 0.07 && inner.h > outer.h * 0.6) return a === inner
  }
  // Letters inside a frame or a speech bubble that was drawn with a line of the same colour.
  if (a.sign === b.sign && inner.text > 0.5 && inner.h < outer.h * 0.8 && inner.w > inner.h * 1.2 && outer.parts.some((r) => r.w > r.h * 1.4 && r.area < 0.25 * r.w * r.h && overlap(r, inner) > 0.95 * area(inner))) return a === inner
  return worth(a) >= worth(b)
}

/** The same letters turn up in several channels, and the holes in letters look like letters too. Keep one of each. */
export function withoutRepeats(lines) {
  lines.sort((a, b) => worth(b) - worth(a))
  let kept = []
  for (const line of lines) {
    const rivals = kept.filter((k) => overlap(k, line) >= 0.35 * Math.min(area(k), area(line)))
    if (rivals.some((k) => wins(k, line))) continue
    kept = kept.filter((k) => !rivals.includes(k))
    kept.push(line)
  }
  return kept
}

/** Letters that were left out of a line, such as the last one, full stops and loose strokes of Chinese characters. */
function absorb(line) {
  const parts = new Set(line.parts), pool = line.pool.filter((r) => !parts.has(r) && r.sign === line.sign && apart(r.lab, line.lab) < 0.09)
  let box = boxOf(line.parts)
  for (let more = true; more;) {
    more = false
    for (const r of pool) {
      if (parts.has(r) || r.y < box.y - box.h * 0.12 || r.y + r.h > box.y + box.h * 1.12) continue
      if (r.x > box.x + box.w + box.h * 0.6 || r.x + r.w < box.x - box.h * 0.6 || r.stroke > line.pen * 1.8 + 1) continue
      parts.add(r); box = boxOf([...parts]); more = true
    }
  }
  return { ...line, ...box, parts: [...parts] }
}

/** Words on one line that share a height and a colour become one piece of text. */
function joinWords(lines) {
  lines.sort((a, b) => a.x - b.x)
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const a = lines[i], b = lines[j], tall = Math.max(a.h, b.h), gap = b.x - a.x - a.w
    if (gap > tall * 1.6 || gap < -tall * 0.3 || a.sign !== b.sign || Math.min(a.h, b.h) < tall * 0.6) continue
    if (Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) < Math.min(a.h, b.h) * 0.75 || apart(a.lab, b.lab) > 0.08) continue
    const parts = [...a.parts, ...b.parts]
    lines[i] = { ...a, parts, pool: a.pool, ...boxOf(parts), text: Math.max(a.text, b.text) }
    lines.splice(j, 1)
    j = i
  }
  return lines
}

/** Every group of patches that could be a line, before anything is thrown away. The fitting script uses this too. */
export function candidates({ data, width, height }) {
  const lines = []
  for (const [index, channel] of channels(data, width, height).entries()) {
    const all = findRegions(channel, data, width, height), parts = all.filter(couldBeLetter)
    for (const r of all) { r.lab = oklab(linear(r.rgb)); r.beyond = oklab(linear(r.around)); r.step = apart(r.lab, r.beyond) }
    for (const sign of [1, -1]) for (const line of group(parts.filter((r) => r.sign === sign))) {
      const box = boxOf(line)
      // One patch on its own is only a word if its letters touch.
      if (line.length === 1 && (box.w < box.h * 1.6 || line[0].thickest > box.h * 0.4)) continue
      if (box.w < box.h * 0.8 || box.h > height * 0.4) continue
      lines.push({ ...box, plain: index === 0, solid: line.length === 1 && line[0].area > 0.55 * box.w * box.h, parts: line, pool: all, pen: median(line.map((r) => r.stroke)), sign, lab: middleLab(line.map((r) => r.lab)), beyond: middleLab(line.map((r) => r.beyond)), features: features(line, box, height) })
    }
  }
  return lines
}

/** Finds lines of text. `text` says how likely each one is to be text, from 0 to 1. */
export function findText(image, least = 0.3) {
  const lines = candidates(image)
  for (const line of lines) line.text = looksLikeText(line.features)
  const best = withoutRepeats(lines.filter((l) => l.text >= 0.15))
  for (const line of best) line.text = chance(line.text)
  const found = joinWords(withoutRepeats(best.filter((l) => l.text >= least).map((l) => (l.text > 0.4 ? absorb(l) : l))))
  // With three shapes or fewer there is too little to go by to be sure.
  for (const line of found) if (line.parts.length <= 3) line.text = Math.min(line.text, 0.65)
  return found
}
