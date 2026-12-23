// Finds things with the same shape and different colours, where the two colours look alike to colour-blind players.
import { apart, distance, distanceSeen, linear, oklab, VIEW_NAMES } from './colour.js'

const CLOSE = 12 // how much neighbouring pixels may differ and still be one flat patch
const GRID = 12

function flatPatches({ data, width: w, height: h }) {
  const n = w * h, mark = new Int32Array(n), stack = new Int32Array(n), found = []
  const least = Math.max(36, (h * 0.012) ** 2), most = h * 0.2
  let id = 0
  for (let s = 0; s < n; s++) {
    if (mark[s]) continue
    let top = 0, area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, r = 0, g = 0, b = 0
    mark[s] = ++id; stack[top++] = s
    while (top) {
      const p = stack[--top], x = p % w, y = (p / w) | 0, a = p * 4
      area++; r += data[a]; g += data[a + 1]; b += data[a + 2]
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
      for (let d = 0; d < 4; d++) {
        const q = d === 0 ? p - 1 : d === 1 ? p + 1 : d === 2 ? p - w : p + w
        if (q < 0 || q >= n || mark[q] || (d === 0 && x === 0) || (d === 1 && x === w - 1)) continue
        const c = q * 4
        if (Math.abs(data[a] - data[c]) > CLOSE || Math.abs(data[a + 1] - data[c + 1]) > CLOSE || Math.abs(data[a + 2] - data[c + 2]) > CLOSE) continue
        mark[q] = id; stack[top++] = q
      }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1
    if (area < least || bh > most || bw > w * 0.3 || Math.min(bw, bh) < 5 || area < bw * bh * 0.25) continue
    const shape = new Uint8Array(GRID * GRID)
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) shape[y * GRID + x] = mark[(y0 + Math.floor(((y + 0.5) * bh) / GRID)) * w + x0 + Math.floor(((x + 0.5) * bw) / GRID)] === id ? 1 : 0
    found.push({ x: x0, y: y0, w: bw, h: bh, rgb: [r, g, b].map((v) => Math.round(v / area)), shape })
  }
  return found
}

const sameShape = (a, b) => {
  if (Math.abs(a.w - b.w) > Math.max(2, a.w * 0.12) || Math.abs(a.h - b.h) > Math.max(2, a.h * 0.12)) return false
  let d = 0
  for (let i = 0; i < a.shape.length; i++) d += a.shape[i] ^ b.shape[i]
  return d <= GRID * GRID * 0.07
}

export function findTwins(image, texts) {
  const inText = (p) => texts.some((t) => p.x + p.w / 2 > t.x && p.x + p.w / 2 < t.x + t.w && p.y + p.h / 2 > t.y && p.y + p.h / 2 < t.y + t.h)
  const shapes = []
  for (const p of flatPatches(image).slice(0, 6000)) {
    if (inText(p)) continue
    const s = shapes.find((k) => sameShape(k[0], p))
    s ? s.push(p) : shapes.push([p])
  }
  const twins = []
  for (const group of shapes) {
    const colours = []
    for (const p of group) {
      const lab = oklab(linear(p.rgb)), c = colours.find((k) => apart(k.lab, lab) < 0.05)
      c ? c.boxes.push(p) : colours.push({ lab, rgb: p.rgb, boxes: [p] })
    }
    // Dozens of colours or hundreds of copies mean a texture and not a set of things to tell apart.
    if (colours.length < 2 || colours.length > 8) continue
    for (let i = 0; i < colours.length; i++) for (let j = i + 1; j < colours.length; j++) {
      const a = colours[i], b = colours[j], plain = distance(a.rgb, b.rgb)
      if (plain < 0.12) continue
      const views = VIEW_NAMES.map((view) => [view, distanceSeen(view, a.rgb, b.rgb)]).filter(([, d]) => d < 0.055 && d < plain * 0.4)
      if (views.length) twins.push({ a, b, views, plain, many: group.length > 30 })
    }
  }
  return twins
}
