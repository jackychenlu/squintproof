// Finds every patch of the picture that stands out from what is around it, at any brightness level.
// This is the "maximally stable regions" idea: build the tree of all brighter-than-x patches, then keep
// the patches that barely change while x moves. Letters do that, because they have an edge all round.

const STEP = 5

/** Patches brighter than their surroundings in an 8-bit channel. Pass the inverted channel for darker ones. */
function brightPatches(g, w, h, limit) {
  const n = w * h
  const start = new Int32Array(257)
  for (let i = 0; i < n; i++) start[256 - g[i]]++
  for (let i = 1; i < 257; i++) start[i] += start[i - 1]
  const order = new Int32Array(n)
  for (let i = 0; i < n; i++) order[start[255 - g[i]]++] = i

  // Union-find from the brightest pixel down. Patches connect across corners too, for pixel fonts.
  const parent = new Int32Array(n).fill(-1), root = new Int32Array(n)
  for (let k = 0; k < n; k++) {
    const p = order[k], x = p % w
    parent[p] = root[p] = p
    const left = x > 0, right = x < w - 1, up = p >= w, down = p < n - w
    for (let d = 0; d < 8; d++) {
      let q
      if (d === 0) { if (!left) continue; q = p - 1 }
      else if (d === 1) { if (!right) continue; q = p + 1 }
      else if (d === 2) { if (!up) continue; q = p - w }
      else if (d === 3) { if (!down) continue; q = p + w }
      else if (d === 4) { if (!up || !left) continue; q = p - w - 1 }
      else if (d === 5) { if (!up || !right) continue; q = p - w + 1 }
      else if (d === 6) { if (!down || !left) continue; q = p + w - 1 }
      else { if (!down || !right) continue; q = p + w + 1 }
      if (parent[q] < 0) continue
      let r = q
      while (root[r] !== r) { root[r] = root[root[r]]; r = root[r] }
      if (r !== p) { root[r] = p; parent[r] = p }
    }
  }
  for (let k = n - 1; k >= 0; k--) {
    const p = order[k], q = parent[p]
    if (g[parent[q]] === g[q]) parent[p] = parent[q]
  }

  const area = new Int32Array(n).fill(1)
  const x0 = new Uint16Array(n), x1 = new Uint16Array(n), y0 = new Uint16Array(n), y1 = new Uint16Array(n)
  for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) { x0[p] = x1[p] = x; y0[p] = y1[p] = y }
  const biggest = new Int32Array(n).fill(-1) // the largest patch directly inside this one
  for (let k = 0; k < n; k++) {
    const p = order[k], q = parent[p]
    if (q === p) continue
    area[q] += area[p]
    if (x0[p] < x0[q]) x0[q] = x0[p]
    if (x1[p] > x1[q]) x1[q] = x1[p]
    if (y0[p] < y0[q]) y0[q] = y0[p]
    if (y1[p] > y1[q]) y1[q] = y1[p]
    if (g[p] !== g[q] && (biggest[q] < 0 || area[p] > area[biggest[q]])) biggest[q] = p
  }

  const fits = (p) => {
    const bw = x1[p] - x0[p] + 1, bh = y1[p] - y0[p] + 1
    return area[p] >= 6 && bh >= 4 && bh <= limit.height && bw <= limit.width && bw <= bh * 30
  }
  const growth = new Float32Array(n).fill(-1)
  const grow = (p) => {
    if (growth[p] >= 0) return growth[p]
    let up = p, down = p
    while (parent[up] !== up && g[parent[up]] >= g[p] - STEP) up = parent[up]
    if (parent[up] === up) return (growth[p] = 99)
    while (biggest[down] >= 0 && g[biggest[down]] <= g[p] + STEP) down = biggest[down]
    return (growth[p] = (area[up] - area[down]) / area[p])
  }
  const found = []
  for (let k = 0; k < n; k++) {
    const p = order[k], q = parent[p]
    if (q === p || g[q] === g[p] || !fits(p)) continue
    const v = grow(p)
    if (v > 0.9) continue
    // Keep it only if neither the next patch out nor the next one in is steadier.
    if (fits(q) && grow(q) < v) continue
    const c = biggest[p]
    if (c >= 0 && fits(c) && grow(c) <= v) continue
    found.push({ seed: p, level: g[p], area: area[p], x: x0[p], y: y0[p], w: x1[p] - x0[p] + 1, h: y1[p] - y0[p] + 1, growth: v })
  }
  // One letter often gives several steady patches, each a pixel's edge larger than the last. Keep the steadiest.
  const state = new Uint8Array(n), kept = []
  for (const r of found.sort((a, b) => a.growth - b.growth || b.area - a.area)) {
    if (state[r.seed]) continue
    const above = []
    let taken = false
    for (let p = r.seed; parent[p] !== p && area[parent[p]] <= 2 * r.area;) { p = parent[p]; if (state[p] === 1) { taken = true; break } above.push(p) }
    if (taken) continue
    for (const p of above) state[p] = 2
    state[r.seed] = 1
    kept.push(r)
  }
  return kept
}

/** Cuts a patch out of the picture as a mask of its own box, and measures its strokes. */
function cutOut(r, g, w, h, rgba, scratch) {
  const mask = new Uint8Array(r.w * r.h)
  const inside = (p) => g[p] >= r.level
  const at = (p) => (((p / w) | 0) - r.y) * r.w + (p % w) - r.x
  let top = 0
  scratch[top++] = r.seed
  mask[at(r.seed)] = 1
  while (top) {
    const p = scratch[--top], px = p % w - r.x, py = ((p / w) | 0) - r.y
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = px + dx, y = py + dy
      if (x < 0 || y < 0 || x >= r.w || y >= r.h || mask[y * r.w + x]) continue
      const q = p + dy * w + dx
      if (inside(q)) { mask[y * r.w + x] = 1; scratch[top++] = q }
    }
  }
  r.mask = mask
  // How deep each pixel lies inside the patch gives the stroke width.
  const W = r.w + 2, depth = new Uint8Array(W * (r.h + 2))
  let edge = 0, deepest = 0
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    if (!mask[y * r.w + x]) continue
    const i = (y + 1) * W + x + 1
    depth[i] = Math.min(254, Math.min(depth[i - 1], depth[i - W], depth[i - W - 1], depth[i - W + 1])) + 1
  }
  for (let y = r.h - 1; y >= 0; y--) for (let x = r.w - 1; x >= 0; x--) {
    const i = (y + 1) * W + x + 1
    if (!depth[i]) continue
    depth[i] = Math.min(depth[i], Math.min(254, depth[i + 1], depth[i + W], depth[i + W + 1], depth[i + W - 1]) + 1)
    if (depth[i] === 1) edge++
    if (depth[i] > deepest) deepest = depth[i]
  }
  r.stroke = Math.max(1, (2 * r.area) / Math.max(edge, 1) - 1)
  r.thickest = 2 * deepest - 1
  // Its colour, from the pixels furthest from the edge, because edge pixels are blended with the background.
  // And the colour two pixels outside its edge, with how much both of them vary.
  const inner = [0, 0, 0, 0], outer = [0, 0, 0, 0]
  let inN = 0, outN = 0
  const add = (sum, p) => {
    const a = rgba[p * 4], b = rgba[p * 4 + 1], c = rgba[p * 4 + 2]
    sum[0] += a; sum[1] += b; sum[2] += c; sum[3] += a * a + b * b + c * c
  }
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const d = depth[(y + 1) * W + x + 1]
    if (!d) continue
    const X = x + r.x, Y = y + r.y
    if (d >= Math.max(1, deepest * 0.6)) { add(inner, Y * w + X); inN++ }
    if (d > 1) continue
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const u = x + dx, v = y + dy, U = X + dx, V = Y + dy
      if (U < 0 || V < 0 || U >= w || V >= h || (u >= 0 && v >= 0 && u < r.w && v < r.h && mask[v * r.w + u])) continue
      add(outer, V * w + U); outN++
    }
  }
  const settle = (sum, n) => {
    const rgb = sum.slice(0, 3).map((v) => v / n)
    return [rgb.map(Math.round), Math.sqrt(Math.max(0, sum[3] / n - rgb.reduce((t, v) => t + v * v, 0)))]
  }
  ;[r.rgb, r.roughIn] = settle(inner, inN)
  ;[r.around, r.roughOut] = outN ? settle(outer, outN) : [r.rgb, 0]
  return r
}

/** Every patch in one channel, both brighter and darker than what surrounds it. */
export function findRegions(channel, rgba, w, h) {
  const limit = { height: Math.max(12, h * 0.35), width: w * 0.95 }
  const scratch = new Int32Array(w * h)
  const flipped = channel.map((v) => 255 - v)
  return [[channel, 1], [flipped, -1]].flatMap(([g, sign]) =>
    brightPatches(g, w, h, limit).map((r) => Object.assign(cutOut(r, g, w, h, rgba, scratch), { sign })))
}
