import workerCode from 'worker-code'
import sample from 'sample'
import { read, readBox, judge } from './check.js'
import { repaint } from './colour.js'
import { PHONES } from './devices.js'
import { WORDS } from './words.js'

const $ = (id) => document.getElementById(id)
const state = { lang: /^zh/i.test(navigator.language) ? 'zh' : 'en', where: 'pc', eyes: 'none', image: null, seen: null, sample: true, hidden: new Set(), chosen: null, drawing: false, box: null, note: '', round: 0 }
let result = null
const t = () => WORDS[state.lang]
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e }

// ---- The check runs beside the page, so that the page stays usable ----
let worker = null, next = 0
const waiting = new Map()
try {
  worker = new Worker(URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' })))
  worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); data.error ? w?.fail(new Error(data.error)) : w?.done(data.answer) }
  worker.onerror = () => { for (const w of waiting.values()) w.fail(new Error('worker')); waiting.clear(); worker = null }
} catch { worker = null }
function ask(job, box) {
  if (!worker) return Promise.resolve().then(() => (job === 'box' ? readBox(state.image, box) : read(state.image)))
  return new Promise((done, fail) => { const id = ++next; waiting.set(id, { done, fail }); worker.postMessage({ id, job, box, image: state.image }) })
}

// ---- Opening a picture ----
async function open(file, isSample = false) {
  const round = ++state.round
  state.note = ''
  try {
    const url = typeof file === 'string' ? file : URL.createObjectURL(file)
    const img = new Image()
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('picture')); img.src = url })
    if (typeof file !== 'string') URL.revokeObjectURL(url)
    if (round !== state.round) return
    const w = img.naturalWidth, h = img.naturalHeight
    if (w * h > 4e7) { state.note = t().tooBig; return show() }
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const pen = c.getContext('2d', { willReadFrequently: true })
    pen.fillStyle = '#000'; pen.fillRect(0, 0, w, h) // see-through parts count as black, as they do in a game window
    pen.drawImage(img, 0, 0)
    const { data } = pen.getImageData(0, 0, w, h)
    Object.assign(state, { image: { data, width: w, height: h }, seen: null, sample: isSample, chosen: null, drawing: false, box: null })
    state.hidden.clear()
  } catch { if (round === state.round) { state.note = t().badFile; show() } return }
  paint(); show()
  try {
    const seen = await ask('read')
    if (round === state.round) state.seen = seen
  } catch { if (round === state.round) { state.note = t().failed; state.seen = { width: state.image.width, height: state.image.height, texts: [], twins: [] } } }
  if (round === state.round) show()
}

// ---- The picture ----
function paint() {
  const { image, eyes } = state, c = $('picture')
  c.width = image.width; c.height = image.height
  const copy = new ImageData(new Uint8ClampedArray(image.data), image.width, image.height)
  if (eyes !== 'none') repaint(eyes, copy.data)
  c.getContext('2d').putImageData(copy, 0, 0)
  $('stage').classList.toggle('tall', image.height > image.width)
}
const svg = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e }
const box = (b, cls, pad = 0) => svg('rect', { x: b.x - pad, y: b.y - pad, width: b.w + 2 * pad, height: b.h + 2 * pad, rx: Math.min(pad * 1.5, 8), class: cls })

function marks() {
  const { image, seen } = state, layer = $('marks'), out = []
  layer.setAttribute('viewBox', `0 0 ${image.width} ${image.height}`)
  const pad = image.width / 160
  if (result) {
    if (result.screen.safe) { const s = result.screen.safe; out.push(box(s, 'safe'), ...result.screen.holes.map((h) => svg('rect', { x: h.x, y: h.y, width: h.w, height: h.h, rx: Math.min(h.w, h.h) / 2, class: 'hole' }))) }
    for (const x of seen.texts) if (x.text >= 0.4) out.push(box(x, 'text', pad * 0.4))
    for (const f of shown().filter((f) => f.level !== 'unsure' || f.key === state.chosen)) for (const b of f.boxes) {
      const e = box(b, `mark ${f.level}${f.key === state.chosen ? ' chosen' : ''}`, pad)
      e.addEventListener('click', () => choose(f.key, true))
      out.push(e)
    }
  }
  if (state.box) out.push(box(state.box, 'mine'))
  layer.replaceChildren(...out)
}

// ---- The list ----
const keyOf = (f) => `${f.kind}@${f.boxes[0].x},${f.boxes[0].y},${f.boxes.length}`
const shown = () => result.findings.filter((f) => !state.hidden.has(f.key))

function item(f) {
  const w = t(), [title, words] = w.kinds[f.kind](f.facts), li = make('li', '', f.level)
  li.dataset.key = f.key
  const b = make('button', '', 'finding')
  b.type = 'button'
  b.setAttribute('aria-pressed', f.key === state.chosen)
  const head = make('span', '', 'head')
  head.append(make('strong', title), make('span', w.levels[f.level], 'sure'))
  b.append(head, make('span', words, 'words'))
  if (f.doubts.length) b.append(make('span', f.doubts.map((d) => w.doubts[d]).join(state.lang === 'zh' ? '' : ' '), 'doubt'))
  b.addEventListener('click', () => choose(f.key))
  const hide = make('button', w.hide, 'hide')
  hide.type = 'button'
  hide.addEventListener('click', () => { state.hidden.add(f.key); if (state.chosen === f.key) state.chosen = null; show() })
  li.append(b, hide)
  return li
}
function choose(key, scroll = false) {
  state.chosen = state.chosen === key && !scroll ? null : key
  show()
  if (scroll) [...document.querySelectorAll('#results li')].find((e) => e.dataset.key === key)?.scrollIntoView?.({ block: 'nearest' })
}

function show() {
  const w = t()
  document.documentElement.lang = state.lang === 'zh' ? 'zh-Hant' : 'en'
  for (const e of document.querySelectorAll('[data-w]')) e.textContent = w[e.dataset.w]
  for (const o of document.querySelectorAll('#eyes option')) o.textContent = w.views[o.value]
  for (const o of document.querySelectorAll('#where option')) o.textContent = PHONES[o.value]?.name || (o.value === 'phone-plain' ? w.plain : w[o.value])
  $('draw').textContent = state.drawing ? w.drawing : w.draw
  $('draw').setAttribute('aria-pressed', state.drawing)
  $('stage').classList.toggle('drawing', state.drawing)
  $('sample').hidden = !state.sample
  $('note').textContent = state.note
  $('note').hidden = !state.note
  const ready = Boolean(state.image && state.seen)
  $('draw').disabled = $('copy').disabled = !ready
  $('stage').setAttribute('aria-busy', !ready)
  result = ready ? judge(state.seen, state.where) : null
  if (result) for (const f of result.findings) f.key = keyOf(f)
  if (state.image) marks()
  const all = result ? shown() : [], sure = all.filter((f) => f.level !== 'unsure'), rest = all.filter((f) => f.level === 'unsure')
  $('count').textContent = ready ? w.count(sure.length) : w.working
  $('found').textContent = ready ? w.texts(state.seen.texts.filter((x) => x.text >= 0.4).length) + (sure.length ? '' : ` ${w.clear}`) : ''
  $('list').replaceChildren(...sure.map(item))
  $('rest').hidden = !rest.length
  $('rest-name').textContent = w.unsure(rest.length)
  $('rest-list').replaceChildren(...rest.map(item))
  $('undo').hidden = !state.hidden.size
}

function asText() {
  const w = t()
  return shown().filter((f) => f.level !== 'unsure').map((f) => {
    const [title, words] = w.kinds[f.kind](f.facts), b = f.boxes[0]
    return `- ${title} (${w.levels[f.level]}, x ${Math.round(b.x)}, y ${Math.round(b.y)}): ${words}`
  }).join('\n')
}

// ---- Drawing a box round text that was missed ----
let from = null
const place = (e) => {
  const r = $('marks').getBoundingClientRect(), { width, height } = state.image
  return { x: Math.min(width, Math.max(0, ((e.clientX - r.left) / r.width) * width)), y: Math.min(height, Math.max(0, ((e.clientY - r.top) / r.height) * height)) }
}
$('marks').addEventListener('pointerdown', (e) => { if (!state.drawing) return; e.preventDefault(); from = place(e); $('marks').setPointerCapture?.(e.pointerId) })
$('marks').addEventListener('pointermove', (e) => {
  if (!from) return
  const p = place(e)
  state.box = { x: Math.min(p.x, from.x), y: Math.min(p.y, from.y), w: Math.abs(p.x - from.x), h: Math.abs(p.y - from.y) }
  marks()
})
$('marks').addEventListener('pointercancel', () => { from = state.box = null; marks() })
$('marks').addEventListener('pointerup', async () => {
  const b = state.box, round = state.round
  from = null
  if (!b || b.w < 6 || b.h < 6) { state.box = null; return marks() }
  state.drawing = false
  let text = null
  try { text = await ask('box', b) } catch { /* said below */ }
  if (round !== state.round) return
  state.box = null
  state.note = text ? '' : t().noText
  if (text) {
    // It replaces whatever was found in the same place.
    const covers = (o) => o.x + o.w / 2 > text.x && o.x + o.w / 2 < text.x + text.w && o.y + o.h / 2 > text.y && o.y + o.h / 2 < text.y + text.h
    state.seen.texts = [...state.seen.texts.filter((o) => !covers(o)), text]
  }
  show()
})

// ---- Controls ----
$('where').append(...['pc', 'tv', ...Object.keys(PHONES)].map((v) => { const o = make('option'); o.value = v; return o }))
$('eyes').append(...Object.keys(WORDS.en.views).map((v) => { const o = make('option'); o.value = v; return o }))
$('where').addEventListener('change', (e) => { state.where = e.target.value; state.chosen = null; show() })
$('eyes').addEventListener('change', (e) => { state.eyes = e.target.value; if (state.image) paint() })
$('lang').addEventListener('click', () => { state.lang = state.lang === 'zh' ? 'en' : 'zh'; state.note = ''; show() })
$('draw').addEventListener('click', () => { state.drawing = !state.drawing; state.note = ''; show() })
$('undo').addEventListener('click', () => { state.hidden.clear(); show() })
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(asText()); $('copy').textContent = t().copied; setTimeout(() => { $('copy').textContent = t().copy }, 1500) } catch { /* the list is on the page anyway */ }
})
$('file').addEventListener('change', (e) => { if (e.target.files[0]) open(e.target.files[0]); e.target.value = '' })
addEventListener('dragover', (e) => { e.preventDefault(); $('stage').classList.add('over') })
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('stage').classList.remove('over') })
addEventListener('drop', (e) => { e.preventDefault(); $('stage').classList.remove('over'); const f = e.dataTransfer?.files?.[0]; if (f) open(f) })
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (f) open(f) })

show()
open(sample, true)
