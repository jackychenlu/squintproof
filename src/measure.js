// Measures one line of text: how tall it is and how well it stands out.
import { contrast, contrastSeen, luminance, VIEW_NAMES } from './colour.js'

const sorted = (list) => [...list].sort((a, b) => a - b)
const part = (list, share) => sorted(list)[Math.min(list.length - 1, Math.floor(list.length * share))]
const middleColour = (list) => [0, 1, 2].map((c) => part(list.map((p) => p[c]), 0.5))

/**
 * The guideline measures from the top of "d" to the bottom of "g". A line such as "SCORE" has neither,
 * so its real size is somewhat larger than what can be seen. The answer is the least and the most it can be.
 */
export function textSize(line) {
  const H = line.h, body = line.parts.filter((r) => r.h > H * 0.35)
  if (body.length < 3) return [H, H * 1.35]
  const drop = body.map((r) => (line.y + H - r.y - r.h) / H), lowTops = body.filter((r) => r.y - line.y > H * 0.12).length / body.length
  const hanging = drop.filter((v) => v < 0.08).length / body.length
  return hanging < 0.45 && part(drop, 0.5) > 0.1 && lowTops > 0.2 ? [H * 0.98, H * 1.1] : [H, H * 1.35]
}

/** Text and background colours, and their contrast in a typical and in the worst place. */
export function textContrast(line, { data, width, height }) {
  const reach = Math.max(3, Math.min(12, Math.round(line.parts.reduce((t, r) => t + r.stroke, 0) / line.parts.length) + 1))
  const X = line.x - reach, Y = line.y - reach, W = line.w + 2 * reach, H = line.h + 2 * reach
  const away = new Uint8Array(W * H).fill(255), owner = new Uint16Array(W * H)
  line.parts.forEach((r, i) => {
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.mask[y * r.w + x]) { const p = (y + r.y - Y) * W + x + r.x - X; away[p] = 0; owner[p] = i }
  })
  // Walk outwards from the letters one step at a time. Each step is a band around its own letter.
  let front = []
  for (let p = 0; p < W * H; p++) if (away[p] === 0) front.push(p)
  const rgb = (p) => {
    const x = (p % W) + X, y = ((p / W) | 0) + Y
    if (x < 0 || y < 0 || x >= width || y >= height) return null
    const q = (y * width + x) * 4
    return [data[q], data[q + 1], data[q + 2]]
  }
  const own = line.parts.map(() => []), bands = line.parts.map(() => [])
  for (const p of front) own[owner[p]].push(rgb(p))
  for (let d = 1; d <= reach; d++) {
    const next = []
    for (const p of front) for (const q of [p - 1, p + 1, p - W, p + W]) {
      if (q < 0 || q >= W * H || away[q] <= d || Math.abs((q % W) - (p % W)) > 1) continue
      away[q] = d; owner[q] = owner[p]; next.push(q)
      const c = rgb(q)
      if (!c) continue
      const r = line.parts[owner[q]]
      c.side = ((q % W) + X > r.x + r.w / 2 ? 1 : 0) + (((q / W) | 0) + Y > r.y + r.h / 2 ? 2 : 0)
      ;(bands[owner[q]][d - 1] ??= []).push(c)
    }
    front = next
  }
  const letters = []
  line.parts.forEach((r, i) => {
    const near = bands[i].filter((b) => b?.length > 3)
    if (!near.length || r.h < line.h * 0.3) return
    // Thin letters are mostly blended edge pixels. The ones that differ most from the background are closest to the real colour.
    const behind = luminance(...middleColour(near.at(-1)))
    const ink = r.thickest >= 5 ? r.rgb : middleColour(own[i].map((c) => [Math.abs(luminance(...c) - behind), c]).sort((a, b) => b[0] - a[0]).slice(0, Math.max(2, own[i].length * 0.35)).map((v) => v[1]))
    // An outline or a panel counts as the background if it stands out more than what lies further away.
    let best = null
    for (const b of near) {
      const typical = part(b.map((c) => contrast(ink, c)), 0.5)
      if (best && typical <= best.typical) continue
      // Each quarter of the letter on its own, because a letter can stand half on something bright.
      const corners = [0, 1, 2, 3].map((k) => b.filter((c) => c.side === k)).filter((list) => list.length > 3).map((list) => part(list.map((c) => contrast(ink, c)), 0.5))
      best = { typical, corners, paper: middleColour(b), ink }
    }
    letters.push(best)
  })
  if (!letters.length) return null
  const ink = middleColour(letters.map((l) => l.ink)), paper = middleColour(letters.map((l) => l.paper))
  const typical = part(letters.map((l) => l.typical), 0.5)
  const seen = Object.fromEntries(VIEW_NAMES.map((v) => [v, part(letters.map((l) => contrastSeen(v, l.ink, l.paper)), 0.5)]))
  const thin = line.parts.reduce((t, r) => t + r.thickest, 0) / line.parts.length < 3
  return { ink, paper, typical, worst: part(letters.flatMap((l) => (l.corners.length ? l.corners : [l.typical])), 0.08), seen, thin }
}
