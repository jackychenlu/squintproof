// Draws made-up game screens. All the art is original. Every text it writes is written down in `texts`,
// with its true size and colours, so that the tests know the right answer.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { existsSync, readFileSync } from 'node:fs'

const dir = new URL('../node_modules/@fontsource/', import.meta.url).pathname
const load = (file, name) => GlobalFonts.registerFromPath(`${dir}${file}`, name)
load('press-start-2p/files/press-start-2p-latin-400-normal.woff2', 'Press Start 2P')
load('vt323/files/vt323-latin-400-normal.woff2', 'VT323')
load('bangers/files/bangers-latin-400-normal.woff2', 'Bangers')
load('lora/files/lora-latin-400-normal.woff2', 'Lora')
load('silkscreen/files/silkscreen-latin-400-normal.woff2', 'Silkscreen')
load('luckiest-guy/files/luckiest-guy-latin-400-normal.woff2', 'Luckiest Guy')
load('bungee/files/bungee-latin-400-normal.woff2', 'Bungee')
load('rubik/files/rubik-latin-400-normal.woff2', 'Rubik')
load('rubik/files/rubik-latin-700-normal.woff2', 'Rubik Bold')

// Noto Sans TC comes in about a hundred pieces. Load the pieces that hold the characters used here.
export const CHINESE = '開始遊戲繼續設定離開生命魔力金幣等級分數任務背包商店裝備攻擊防禦速度暫停時間存檔讀取地圖勇者森林城堡寶箱鑰匙對話選擇返回確認取消音樂音效難度普通困難目前剩餘回合獲得經驗值沒有足夠的請按任意鍵小心前方危險，在的裡這裡好像少了什麼看不清楚字太'
const pieces = [...readFileSync(`${dir}noto-sans-tc/400.css`, 'utf8').matchAll(/files\/(noto-sans-tc-\w+-400-normal\.woff2)[^}]*?unicode-range:\s*([^;]+);/g)]
const holds = (range, code) => range.split(',').some((part) => {
  const [a, b = a] = part.trim().replace(/U\+/i, '').split('-').map((v) => parseInt(v, 16))
  return code >= a && code <= b
})
const wanted = pieces.filter(([, , range]) => [...CHINESE].some((c) => holds(range, c.codePointAt(0))))
wanted.forEach(([, file], i) => load(`noto-sans-tc/files/${file}`, `TC${i}`))
export const NOTO_TC = wanted.map((_, i) => `TC${i}`).join(', ')
export const hasSystemChinese = existsSync('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc')

export function random(seed) {
  let a = seed >>> 0
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const r = { next, chance: (p) => next() < p, real: (a, b) => a + next() * (b - a), int: (a, b) => Math.floor(a + next() * (b - a + 1)), pick: (list) => list[Math.floor(next() * list.length)] }
  return r
}
const hsl = (h, s, l) => `hsl(${((h % 360) + 360) % 360} ${s}% ${l}%)`

export class Shot {
  constructor(w, h) {
    this.w = w; this.h = h
    this.canvas = createCanvas(w, h)
    this.c = this.canvas.getContext('2d')
    this.texts = []
  }
  rect(x, y, w, h, fill) { this.c.fillStyle = fill; this.c.fillRect(x, y, w, h) }
  round(x, y, w, h, r, fill, line, width = 2) {
    this.c.beginPath(); this.c.roundRect(x, y, w, h, r)
    if (fill) { this.c.fillStyle = fill; this.c.fill() }
    if (line) { this.c.strokeStyle = line; this.c.lineWidth = width; this.c.stroke() }
  }
  shape(points, fill) {
    this.c.beginPath(); points.forEach(([x, y], i) => (i ? this.c.lineTo(x, y) : this.c.moveTo(x, y))); this.c.closePath()
    this.c.fillStyle = fill; this.c.fill()
  }
  disc(x, y, r, fill) { this.c.beginPath(); this.c.arc(x, y, r, 0, 7); this.c.fillStyle = fill; this.c.fill() }
  heart(x, y, s, fill) {
    this.disc(x + s * 0.28, y + s * 0.3, s * 0.26, fill); this.disc(x + s * 0.72, y + s * 0.3, s * 0.26, fill)
    this.shape([[x + s * 0.05, y + s * 0.42], [x + s * 0.95, y + s * 0.42], [x + s * 0.5, y + s * 0.95]], fill)
  }
  gem(x, y, s, fill) { this.shape([[x + s * 0.5, y], [x + s, y + s * 0.4], [x + s * 0.5, y + s], [x, y + s * 0.4]], fill) }
  /** Writes text with its baseline at y. The colours are what the text was meant to have. */
  write(text, x, y, size, font, fill, { outline, outlineWidth = 2, shadow, middle = false, ...facts } = {}) {
    const c = this.c
    c.font = `${size}px ${font}`
    const m = c.measureText(text)
    if (middle) x -= m.width / 2
    if (shadow) { c.fillStyle = shadow; c.fillText(text, x + Math.max(1, size / 14), y + Math.max(1, size / 14)) }
    if (outline) { c.strokeStyle = outline; c.lineWidth = outlineWidth * 2; c.lineJoin = 'round'; c.strokeText(text, x, y) }
    c.fillStyle = fill
    c.fillText(text, x, y)
    const latin = /[A-Za-z0-9]/.test(text), b = c.measureText(latin ? 'dpgl' : text)
    this.texts.push({
      text, size, font, fill,
      x: Math.floor(x - m.actualBoundingBoxLeft), y: Math.floor(y - m.actualBoundingBoxAscent),
      w: Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight), h: Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
      body: b.actualBoundingBoxAscent + b.actualBoundingBoxDescent, ...facts,
    })
    return this
  }
  pixels() { return this.c.getImageData(0, 0, this.w, this.h) }
}

// ---- Backgrounds ----
const sky = (s, r, hue = r.int(0, 360)) => {
  const g = s.c.createLinearGradient(0, 0, 0, s.h), l = r.int(12, 60)
  g.addColorStop(0, hsl(hue, 50, l)); g.addColorStop(1, hsl(hue + r.int(-50, 50), 55, l + r.int(5, 30)))
  s.rect(0, 0, s.w, s.h, g)
}
export const BACKGROUNDS = {
  hills(s, r) {
    sky(s, r)
    const hue = r.int(60, 200)
    for (let k = 0; k < 4; k++) {
      const base = s.h * (0.45 + k * 0.14), a = r.real(20, 90), f = r.real(2, 7), p = r.real(0, 6), pts = [[0, s.h]]
      for (let x = 0; x <= s.w; x += 8) pts.push([x, base + Math.sin((x / s.w) * f + p) * a + Math.sin((x / s.w) * f * 3.1) * a * 0.3])
      s.shape([...pts, [s.w, s.h]], hsl(hue + k * 8, 40, 45 - k * 9))
    }
    for (let i = 0; i < r.int(5, 30); i++) { // trees
      const x = r.int(0, s.w), y = s.h * r.real(0.55, 0.95), t = r.int(20, 120)
      s.rect(x - t * 0.06, y - t * 0.3, t * 0.12, t * 0.3, '#5a3a22')
      for (let k = 0; k < 3; k++) s.shape([[x, y - t * (1 - k * 0.2)], [x - t * (0.18 + k * 0.08), y - t * (0.6 - k * 0.2)], [x + t * (0.18 + k * 0.08), y - t * (0.6 - k * 0.2)]], hsl(hue + 20, 45, 18 + k * 5))
    }
  },
  bricks(s, r) {
    const hue = r.int(0, 360), bw = r.int(24, 90), bh = Math.round(bw * r.real(0.35, 0.6)), gap = r.int(1, 5), l = r.int(15, 45)
    s.rect(0, 0, s.w, s.h, hsl(hue, 20, l + r.pick([-10, 14])))
    for (let y = 0, k = 0; y < s.h; y += bh, k++) for (let x = -(k % 2) * bw * 0.5; x < s.w; x += bw) s.rect(x, y, bw - gap, bh - gap, hsl(hue + r.int(-6, 6), 28, l + r.int(-4, 4)))
  },
  forest(s, r) {
    const hue = r.int(70, 150)
    s.rect(0, 0, s.w, s.h, hsl(hue, 40, 14))
    for (let i = 0; i < 3500; i++) {
      const x = r.int(0, s.w), y = r.int(0, s.h), t = r.int(4, 30), a = r.real(0, 6.3)
      s.shape([[x, y], [x + Math.cos(a) * t, y + Math.sin(a) * t], [x + Math.cos(a + 0.6) * t * 0.7, y + Math.sin(a + 0.6) * t * 0.7]], hsl(hue + r.int(-25, 25), r.int(25, 60), r.int(10, 45)))
    }
  },
  space(s, r) {
    s.rect(0, 0, s.w, s.h, hsl(r.int(200, 290), 50, 6))
    for (let i = 0; i < 600; i++) s.disc(r.int(0, s.w), r.int(0, s.h), r.real(0.4, 2.6), hsl(r.int(0, 360), 30, r.int(50, 95)))
    for (let i = 0; i < 4; i++) { const x = r.int(0, s.w), y = r.int(0, s.h), t = r.int(20, 160), h = r.int(0, 360); s.disc(x, y, t, hsl(h, 45, 35)); s.disc(x - t * 0.2, y - t * 0.2, t * 0.7, hsl(h, 45, 42)) }
  },
  city(s, r) {
    sky(s, r)
    for (let i = 0; i < 26; i++) {
      const w = r.int(50, 190), h = r.int(s.h * 0.2, s.h * 0.8), x = r.int(-40, s.w), l = r.int(8, 40), hue = r.int(200, 280), cell = r.int(10, 26)
      s.rect(x, s.h - h, w, h, hsl(hue, 20, l))
      for (let y = s.h - h + 8; y < s.h; y += cell * 1.4) for (let k = x + 6; k < x + w - cell * 0.6; k += cell) if (r.chance(0.6)) s.rect(k, y, cell * 0.5, cell * 0.7, hsl(48, r.int(20, 90), r.int(l + 8, 75)))
    }
  },
  dungeon(s, r) {
    const t = r.pick([16, 24, 32, 48]), hue = r.int(0, 360), l = r.int(12, 32)
    for (let y = 0; y < s.h; y += t) for (let x = 0; x < s.w; x += t) {
      s.rect(x, y, t, t, hsl(hue, 14, l + r.int(-3, 3)))
      if (r.chance(0.25)) s.rect(x + r.int(0, t - 4), y + r.int(0, t - 4), r.int(2, 6), r.int(2, 6), hsl(hue, 14, l + 12))
      if (r.chance(0.05)) { s.rect(x + t * 0.15, y + t * 0.3, t * 0.7, t * 0.55, '#8a5a2b'); s.rect(x + t * 0.42, y + t * 0.5, t * 0.16, t * 0.2, '#ffd34d') }
    }
  },
  waves(s, r) {
    const hue = r.int(0, 360), l = r.int(25, 55)
    s.rect(0, 0, s.w, s.h, hsl(hue, 45, l))
    s.c.lineWidth = r.int(2, 6)
    for (let y = 0; y < s.h; y += r.int(16, 40)) { s.c.strokeStyle = hsl(hue, 50, l + r.int(3, 18)); s.c.beginPath(); for (let x = 0; x <= s.w; x += 6) s.c.lineTo(x, y + Math.sin(x / r.real(18, 24) + y) * 6); s.c.stroke() }
  },
  cave(s, r) {
    const hue = r.int(0, 360)
    s.rect(0, 0, s.w, s.h, hsl(hue, 25, 20))
    for (let i = 0; i < 500; i++) {
      const x = r.int(0, s.w), y = r.int(0, s.h), t = r.int(8, 90), pts = []
      for (let k = 0; k < 7; k++) pts.push([x + Math.cos(k * 0.9) * t * r.real(0.6, 1), y + Math.sin(k * 0.9) * t * r.real(0.4, 0.8)])
      s.shape(pts, hsl(hue + r.int(-10, 10), 22, r.int(12, 34)))
    }
  },
}

Object.assign(BACKGROUNDS, {
  strata(s, r) { // layers of rock, cables, long thin lines
    const hue = r.int(0, 360), l = r.int(12, 60)
    s.rect(0, 0, s.w, s.h, hsl(hue, 30, l))
    for (let i = 0; i < r.int(20, 90); i++) {
      let y = r.int(0, s.h), x = r.int(-200, s.w)
      const end = x + r.int(100, s.w), step = r.int(4, 60), rough = r.real(0, 9)
      s.c.strokeStyle = hsl(hue + r.int(-20, 20), 35, l + r.int(-10, 25)); s.c.lineWidth = r.real(1, 9)
      s.c.beginPath(); for (; x < end; x += step) s.c.lineTo(x, (y += r.real(-rough, rough))); s.c.stroke()
    }
  },
  ruins(s, r) { // leaning blocks and dots
    const hue = r.int(0, 360)
    s.rect(0, 0, s.w, s.h, hsl(hue, 20, 30))
    for (let i = 0; i < 220; i++) { s.c.save(); s.c.translate(r.int(0, s.w), r.int(0, s.h)); s.c.rotate(r.real(-0.5, 0.5)); s.rect(0, 0, r.int(6, 90), r.int(6, 60), hsl(hue + r.int(-15, 15), 20, r.int(15, 55))); s.c.restore() }
    for (let i = 0; i < 300; i++) s.disc(r.int(0, s.w), r.int(0, s.h), r.int(1, 7), hsl(hue + 120, 30, r.int(20, 80)))
  },
  crystals(s, r) {
    const hue = r.int(0, 360)
    s.rect(0, 0, s.w, s.h, hsl(hue, 40, 18))
    for (let i = 0; i < 160; i++) {
      const x = r.int(0, s.w), y = r.int(0, s.h), t = r.int(14, 110), a = r.real(-0.4, 0.4), l = r.int(20, 65)
      s.shape([[x, y], [x + t * 0.2, y - t * 0.3], [x + t * (0.2 + a), y - t], [x + t * (a - 0.05), y - t * 0.8]], hsl(hue, 50, l)); s.shape([[x, y], [x + t * (a - 0.05), y - t * 0.8], [x - t * 0.15, y - t * 0.3]], hsl(hue, 50, l - 9))
    }
  },
})

// ---- Things that are not text but come in rows, like text does ----
export const DECOYS = {
  hearts(s, r, x, y) { const t = r.int(12, 44), n = r.int(3, 10), full = r.int(1, n); for (let i = 0; i < n; i++) s.heart(x + i * t * 1.15, y, t, i < full ? '#e8384f' : '#4a2a33') },
  coins(s, r, x, y) { const t = r.int(8, 26); for (let i = 0; i < r.int(3, 9); i++) { s.disc(x + i * t * 2.4, y + t, t, '#f7c325'); s.disc(x + i * t * 2.4, y + t, t * 0.6, '#d99a12') } },
  bar(s, r, x, y) { const n = r.int(5, 16), w = r.int(8, 22), h = r.int(8, 30), hue = r.int(0, 360); for (let i = 0; i < n; i++) s.rect(x + i * (w + 3), y, w, h, i < n * 0.6 ? hsl(hue, 70, 50) : '#222') },
  fence(s, r, x, y) { const h = r.int(20, 70), w = h * 0.18; for (let i = 0; i < r.int(5, 14); i++) s.shape([[x + i * w * 2, y + h], [x + i * w * 2, y + w], [x + i * w * 2 + w / 2, y], [x + i * w * 2 + w, y + w], [x + i * w * 2 + w, y + h]], '#c9a06a'); s.rect(x, y + h * 0.4, w * 14, w * 0.8, '#b08850') },
  slots(s, r, x, y) {
    const t = r.int(28, 80)
    for (let i = 0; i < r.int(3, 9); i++) {
      s.round(x + i * (t + 6), y, t, t, 6, '#2b2f3a', '#6b7280')
      const a = x + i * (t + 6) + t * 0.2, b = y + t * 0.2, q = t * 0.6, hue = r.int(0, 360)
      if (r.chance(0.7)) r.pick([() => s.gem(a, b, q, hsl(hue, 70, 55)), () => s.heart(a, b, q, hsl(hue, 70, 55)), () => { s.rect(a + q * 0.4, b, q * 0.2, q * 0.7, '#cfd8e3'); s.rect(a + q * 0.2, b + q * 0.65, q * 0.6, q * 0.12, '#8a5a2b'); s.rect(a + q * 0.42, b + q * 0.7, q * 0.16, q * 0.3, '#8a5a2b') }, () => { s.disc(a + q / 2, b + q * 0.65, q * 0.35, hsl(hue, 60, 50)); s.rect(a + q * 0.4, b, q * 0.2, q * 0.4, '#cfe8ff') }])()
    }
  },
  grass(s, r, x, y) { for (let i = 0; i < r.int(10, 40); i++) { const h = r.int(8, 30), a = x + i * r.int(5, 9); s.shape([[a, y + 30], [a + 5, y + 30], [a + r.int(-4, 9), y + 30 - h]], hsl(r.int(90, 130), 50, r.int(25, 50))) } },
  runners(s, r, x, y) { // little people
    const t = r.int(16, 60)
    for (let i = 0; i < r.int(2, 6); i++) { const a = x + i * t * r.real(0.9, 1.6), hue = r.int(0, 360); s.disc(a + t * 0.3, y + t * 0.2, t * 0.2, '#f1c9a5'); s.rect(a + t * 0.12, y + t * 0.4, t * 0.36, t * 0.35, hsl(hue, 55, 45)); s.rect(a + t * 0.12, y + t * 0.75, t * 0.12, t * 0.25, '#333'); s.rect(a + t * 0.36, y + t * 0.75, t * 0.12, t * 0.25, '#333') }
  },
  arrows(s, r, x, y) { const t = r.int(12, 40); for (let i = 0; i < r.int(3, 6); i++) { const a = x + i * t * 1.5, d = r.pick([1, -1]), m = a + t / 2; s.shape([[m - d * t / 2, y], [m + d * t / 2, y + t / 2], [m - d * t / 2, y + t]], '#e5e7eb') } },
  rocks(s, r, x, y) { for (let i = 0; i < r.int(3, 9); i++) { const t = r.int(10, 40), pts = []; for (let k = 0; k < 6; k++) pts.push([x + i * 38 + Math.cos(k) * t * r.real(0.5, 0.8), y + 30 + Math.sin(k) * t * 0.5]); s.shape(pts, hsl(30, 8, r.int(30, 60))) } },
}

Object.assign(DECOYS, {
  flags(s, r, x, y) { const t = r.int(14, 40); for (let i = 0; i < r.int(3, 8); i++) { const a = x + i * t * 1.3; s.rect(a, y, t * 0.12, t * 1.4, '#ddd'); s.shape([[a + t * 0.12, y], [a + t * 0.9, y + t * 0.25], [a + t * 0.12, y + t * 0.5]], hsl(r.int(0, 360), 70, 50)) } },
  rails(s, r, x, y) { const hue = r.int(0, 360); for (let k = 0; k < r.int(1, 4); k++) s.rect(x, y + k * r.int(10, 26), r.int(80, 500), r.int(4, 14), hsl(hue, 30, r.int(20, 80))) },
  ladder(s, r, x, y) { const h = r.int(14, 60), n = r.int(5, 16), gap = h * r.real(0.4, 0.9), c = hsl(r.int(0, 360), 30, r.int(25, 85)), t = Math.max(2, h * 0.12); s.rect(x, y, n * gap, t, c); s.rect(x, y + h - t, n * gap, t, c); for (let i = 0; i < n; i++) s.rect(x + i * gap, y, t, h, c) },
  wall(s, r, x, y) { const h = r.int(12, 60), n = r.int(4, 14), c = hsl(r.int(0, 360), 15, r.int(20, 80)); s.rect(x, y + h * 0.5, n * h * 0.8, h * 0.5, c); for (let i = 0; i < n; i++) s.rect(x + i * h * 0.8, y, h * 0.45, h * 0.6, c) },
  critters(s, r, x, y) { // round creatures with an outline, eyes and a shine
    const t = r.int(18, 90)
    for (let i = 0; i < r.int(1, 5); i++) {
      const a = x + i * t * r.real(1.1, 1.8), hue = r.int(0, 360), line = Math.max(2, t * 0.06)
      s.round(a, y, t, t * r.real(0.7, 1.2), t * r.real(0.2, 0.5), hsl(hue, 45, 50), '#151a1c', line)
      s.disc(a + t * 0.35, y + t * 0.35, t * 0.14, '#fff'); s.disc(a + t * 0.68, y + t * 0.35, t * 0.14, '#fff'); s.disc(a + t * 0.37, y + t * 0.36, t * 0.06, '#111'); s.disc(a + t * 0.7, y + t * 0.36, t * 0.06, '#111')
      if (r.chance(0.5)) s.rect(a + t * 0.35, y + t * 0.6, t * 0.3, line, '#151a1c')
      if (r.chance(0.5)) s.shape([[a, y - t * 0.2], [a + t * 0.2, y], [a - t * 0.05, y + t * 0.15]], '#e9dfc7')
    }
  },
  boulders(s, r, x, y) {
    for (let i = 0; i < r.int(1, 5); i++) {
      const t = r.int(20, 90), a = x + i * t * 1.3, pts = [[a, y + t * 0.7], [a + t * 0.15, y + t * 0.2], [a + t * 0.5, y], [a + t * 0.85, y + t * 0.25], [a + t, y + t * 0.7]], l = r.int(35, 65)
      s.shape(pts, hsl(140, 6, l)); s.shape([pts[2], pts[3], pts[4], [a + t * 0.6, y + t * 0.7]], hsl(140, 6, l - 14)); s.shape([pts[1], pts[2], [a + t * 0.45, y + t * 0.15]], hsl(90, 40, l))
      s.c.strokeStyle = '#151a1c'; s.c.lineWidth = Math.max(2, t * 0.05); s.c.beginPath(); pts.forEach((p) => s.c.lineTo(...p)); s.c.closePath(); s.c.stroke()
    }
  },
  plants(s, r, x, y) { for (let i = 0; i < r.int(3, 9); i++) { const t = r.int(10, 34), a = x + i * 30; for (let k = 0; k < 5; k++) s.disc(a + Math.cos(k * 1.26) * t * 0.3, y + Math.sin(k * 1.26) * t * 0.3, t * 0.18, hsl(r.int(0, 360), 60, 60)); s.rect(a - 1, y, 3, t, '#3c7a35') } },
})

const ENGLISH = ['Start Game', 'Continue', 'Settings', 'Quit', 'SCORE 01250', 'LEVEL 7', 'x99', 'HP 84/100', 'Quest: find the lost key', 'Press any button', 'You got a rusty sword!', '12:45', 'Gold 1,204', 'Inventory', 'Not enough mana', 'The bridge is out. Try the old mine.', 'GAME OVER', 'WAVE 3', 'Save', 'Load game', 'Attack +12', 'Speed', 'Back', 'Are you sure?', '3/5', 'New!', 'Audio', 'Difficulty: Hard', 'jump', 'Ammo 30']
export const TRAIN_FONTS = { latin: ['DejaVu Sans', 'DejaVu Serif', 'Liberation Sans', 'Liberation Serif', 'Liberation Mono', 'Rubik', 'Rubik Bold', 'VT323', 'Silkscreen', 'Luckiest Guy', 'Bungee'], chinese: ['WenQuanYi Zen Hei'] }
export const TEST_FONTS = { latin: ['Press Start 2P', 'Bangers', 'Lora', 'DejaVu Sans Mono'], chinese: [NOTO_TC] }
const TRAIN_BACKGROUNDS = ['hills', 'bricks', 'space', 'cave', 'city', 'forest', 'strata', 'ruins'], TEST_BACKGROUNDS = ['waves', 'dungeon', 'hills', 'forest', 'crystals']
const TRAIN_DECOYS = ['hearts', 'coins', 'bar', 'slots', 'grass', 'rocks', 'flags', 'rails', 'plants', 'ladder', 'wall', 'critters', 'critters', 'boulders', 'boulders'], TEST_DECOYS = ['runners', 'arrows', 'slots', 'hearts', 'fence', 'bar']

/** A random screen. `held` uses fonts, backgrounds and objects that the fitting script never sees. */
export function randomShot(seed, held = false) {
  const r = random(seed), [w, h] = r.pick([[1280, 720], [960, 540], [1600, 900], [720, 1280]])
  const s = new Shot(w, h), fonts = held ? TEST_FONTS : TRAIN_FONTS
  BACKGROUNDS[r.pick(held ? TEST_BACKGROUNDS : TRAIN_BACKGROUNDS)](s, r)
  for (let i = 0; i < r.int(2, 7); i++) DECOYS[r.pick(held ? TEST_DECOYS : TRAIN_DECOYS)](s, r, r.int(0, w * 0.8), r.int(0, h * 0.9))
  const taken = []
  for (let i = 0; i < r.int(3, 11); i++) {
    const chinese = r.chance(0.35), size = Math.round(h * r.pick([0.014, 0.018, 0.022, 0.03, 0.045, 0.08]) * r.real(0.9, 1.3)) + 2
    const start = r.int(0, CHINESE.length - 12), text = chinese ? CHINESE.slice(start, start + r.int(2, 10)) : r.pick(ENGLISH)
    const font = chinese ? r.pick(fonts.chinese) : `"${r.pick(fonts.latin)}"`
    s.c.font = `${size}px ${font}`
    const width = s.c.measureText(text).width
    if (width > w * 0.9) continue
    const x = r.int(8, Math.max(9, w - width - 8)), y = r.int(size + 8, h - size)
    const box = [x - 14, y - size * 1.3, x + width + 14, y + size * 0.6]
    if (taken.some((t) => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1])) continue
    taken.push(box)
    const light = r.chance(0.6), hue = r.int(0, 360), sat = r.chance(0.5) ? 0 : r.int(30, 90)
    if (r.chance(0.55)) s.round(box[0], box[1], box[2] - box[0], box[3] - box[1], r.int(0, 12), light ? `hsl(${hue} 30% ${r.int(5, 40)}% / ${r.real(0.5, 1)})` : `hsl(${hue} 30% ${r.int(65, 98)}% / ${r.real(0.6, 1)})`, r.chance(0.3) ? hsl(hue, 30, light ? 75 : 15) : undefined, r.int(1, 4))
    const style = r.int(0, 5)
    s.write(text, x, y, size, font, hsl(r.int(0, 360), sat, light ? r.int(55, 100) : r.int(0, 38)), { outline: style === 0 ? (light ? '#111' : '#fff') : undefined, outlineWidth: Math.max(1, size / 12), shadow: style === 1 ? '#0008' : undefined })
  }
  return s
}
