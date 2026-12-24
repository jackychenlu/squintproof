import workerCode from 'worker-code'
import sample from 'sample'
import { read, readBox, judge } from './check.js'
import { repaint } from './colour.js'
import { PHONES } from './devices.js'
import { drawMarks, elsewhere, reportPage, sameFinding } from './shots.js'
import { WORDS } from './words.js'

const $ = (id) => document.getElementById(id)
// Every screenshot is { name, file, thumb, seen, findings }. Only the one on show keeps its pixels, or twenty of them would fill the memory.
const state = { lang: /^zh/i.test(navigator.language) ? 'zh' : 'en', where: 'pc', eyes: 'none', shots: [], shot: null, image: null, hidden: [], chosen: null, drawing: false, box: null, note: '', pasted: 0 }
let result = null // what the shot on show gives on the chosen screen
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
function ask(job, image, box) {
  if (!worker) return Promise.resolve().then(() => (job === 'box' ? readBox(image, box) : read(image)))
  return new Promise((done, fail) => { const id = ++next; waiting.set(id, { done, fail }); worker.postMessage({ id, job, box, image }) })
}

// ---- Opening pictures ----
async function pixels(file) {
  const url = typeof file === 'string' ? file : URL.createObjectURL(file)
  const img = new Image()
  try {
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('badFile')); img.src = url })
  } finally { if (typeof file !== 'string') URL.revokeObjectURL(url) }
  const w = img.naturalWidth, h = img.naturalHeight
  if (!w || !h) throw new Error('badFile')
  if (w * h > 4e7) throw new Error('tooBig')
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const pen = c.getContext('2d', { willReadFrequently: true })
  pen.fillStyle = '#000'; pen.fillRect(0, 0, w, h) // see-through parts count as black, as they do in a game window
  pen.drawImage(img, 0, 0)
  const { data } = pen.getImageData(0, 0, w, h), k = Math.min(1, 280 / w, 160 / h), t = document.createElement('canvas')
  t.width = Math.max(1, Math.round(w * k)); t.height = Math.max(1, Math.round(h * k))
  t.getContext('2d').drawImage(c, 0, 0, t.width, t.height)
  return { data, width: w, height: h, thumb: t.toDataURL('image/jpeg', 0.8) }
}

async function add(files, isSample = false) {
  const wasSample = state.shots[0]?.sample, fresh = files.map((file) => ({ name: file.name ?? '', file, sample: isSample, many: files.length > 1 }))
  if (!fresh.length) return
  state.note = ''
  if (isSample || wasSample) { state.shots = []; state.hidden = []; state.shot = state.image = null }
  state.shots.push(...fresh)
  show()
  look()
}

/** Looks at the waiting screenshots one after the other. The one on show goes first. */
let looking = false
async function look() {
  if (looking) return
  looking = true
  const failed = []
  for (;;) {
    const waits = (s) => !s.seen
    const shot = state.shot && waits(state.shot) ? state.shot : state.shots.find(waits)
    if (!shot) break
    let image = null
    try {
      image = shot === state.shot && state.image ? state.image : await pixels(shot.file)
    } catch (e) {
      failed.push([shot, e.message])
      drop(shot, true)
      if (!state.shots.length) add([sample], true)
      state.note = failed.length === 1 && !shot.many ? t()[e.message] ?? t().failed : t().skipped(failed.map(([s]) => s.name).join(', '))
      show()
      continue
    }
    shot.thumb = image.thumb
    if (!state.shots.includes(shot)) continue
    if (!state.shot) state.shot = shot
    if (state.shot === shot) { state.image = image; paint() }
    show()
    let seen
    try { seen = await ask('read', image) } catch { seen = { width: image.width, height: image.height, texts: [], twins: [], failed: true } }
    shot.seen = seen
    if (state.shot === shot && seen.failed) state.note = t().failed
    show()
  }
  looking = false
}

async function choosePicture(shot) {
  if (state.shot === shot) return
  Object.assign(state, { shot, image: null, chosen: null, drawing: false, box: null, note: shot.seen?.failed ? t().failed : '' })
  show()
  const image = await pixels(shot.file).catch(() => null)
  if (state.shot !== shot || !image) return
  state.image = image
  paint(); show()
  look()
}

/** Takes a screenshot off the list, and shows its neighbour if it was on show. */
function drop(shot, quiet = false) {
  const i = state.shots.indexOf(shot)
  if (i < 0) return
  state.shots.splice(i, 1)
  if (state.shot === shot) {
    state.shot = state.image = null
    const next = state.shots[Math.min(i, state.shots.length - 1)]
    if (next?.thumb) choosePicture(next)
  }
  if (quiet) return
  if (state.shots.length) show()
  else add([sample], true)
}

/** Everything in a drop, with folders opened. */
async function dropped(transfer) {
  const entries = [...(transfer?.items ?? [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean)
  if (!entries.some((e) => e.isDirectory)) return pictures([...(transfer?.files ?? [])])
  const files = []
  const open = async (entry) => {
    if (entry.isFile) return files.push(await new Promise((ok, no) => entry.file(ok, no)))
    const reader = entry.createReader()
    for (;;) { // it hands out a hundred at a time
      const some = await new Promise((ok, no) => reader.readEntries(ok, no))
      if (!some.length) return
      for (const e of some.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))) await open(e).catch(() => {})
    }
  }
  for (const e of entries) await open(e).catch(() => {})
  return pictures(files)
}
/** Other files in a folder are nobody's mistake. A single file is, so that one gets an answer. */
function pictures(files) {
  const some = files.length > 1 ? files.filter((f) => /^image\//.test(f.type)) : files
  if (files.length && !some.length) { state.note = t().badFile; show() }
  return some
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
  const { image } = state, { seen } = state.shot, layer = $('marks'), out = []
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
const isHidden = (f, shot) => state.hidden.some((h) => (h.shot === shot && h.finding.key === f.key) || (h.everywhere && sameFinding(h.finding, h.size, f, shot.seen)))
const shown = () => state.shot.findings
const clear = (f) => f.level !== 'unsure'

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
  const others = f.level === 'unsure' ? 0 : elsewhere(f, state.shot, state.shots.filter((s) => s.findings)).length
  if (others) b.append(make('span', w.also(others), 'also'))
  b.addEventListener('click', () => choose(f.key))
  const hide = make('button', w.hide, 'hide')
  hide.type = 'button'
  const away = (everywhere) => () => { state.hidden.push({ shot: state.shot, finding: f, size: state.shot.seen, everywhere }); if (state.chosen === f.key) state.chosen = null; show() }
  hide.addEventListener('click', away(false))
  const row = make('div', '', 'hides')
  row.append(hide)
  if (others) {
    const all = make('button', w.hideAll, 'hide')
    all.type = 'button'
    all.addEventListener('click', away(true))
    row.append(all)
  }
  li.append(b, row)
  return li
}
function choose(key, scroll = false) {
  state.chosen = state.chosen === key && !scroll ? null : key
  show()
  if (scroll) [...document.querySelectorAll('#results li')].find((e) => e.dataset.key === key)?.scrollIntoView?.({ block: 'nearest' })
}

/** The row of small pictures, once there is more than one. */
function strip() {
  const w = t(), { shots } = state, done = shots.filter((s) => s.findings)
  $('shots').hidden = $('clear').hidden = shots.length < 2
  if (shots.length < 2) return $('strip').replaceChildren()
  $('total').textContent = done.length < shots.length ? w.looking(done.length + 1, shots.length) : w.total(shots.filter((s) => s.findings.some(clear)).length, shots.length)
  // Kept in place while they change, so that the row does not jump and the keyboard stays where it is.
  const old = new Map([...$('strip').children].map((li) => [li.shot, li]))
  const items = shots.map((shot) => {
    let li = old.get(shot)
    if (!li) {
      li = make('li')
      li.shot = shot
      const b = make('button', '', 'shot'), x = make('button', '×', 'drop')
      b.type = x.type = 'button'
      const img = make('img')
      img.alt = ''
      b.append(img, make('span', shot.name, 'name'), make('span', '', 'badge'))
      b.title = shot.name
      b.addEventListener('click', () => choosePicture(shot))
      x.addEventListener('click', () => drop(shot))
      li.append(b, x)
    }
    const [b, x] = li.children, [img, , badge] = b.children, sure = shot.findings?.filter(clear)
    if (shot.thumb && img.src !== shot.thumb) img.src = shot.thumb
    b.disabled = !shot.thumb
    b.setAttribute('aria-current', shot === state.shot)
    x.setAttribute('aria-label', w.remove(shot.name))
    badge.textContent = !sure ? '…' : sure.length ? w.badge(sure.length) : '✓'
    badge.className = `badge ${sure?.[0]?.level ?? ''}`
    return li
  })
  if (items.length !== old.size || items.some((li, i) => $('strip').children[i] !== li)) $('strip').replaceChildren(...items)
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
  $('sample').hidden = !state.shots[0]?.sample
  $('note').textContent = state.note
  $('note').hidden = !state.note
  const ready = Boolean(state.image && state.shot?.seen), allDone = state.shots.every((s) => s.seen)
  $('draw').disabled = !ready
  $('copy').disabled = $('save').disabled = !ready || !allDone || saving
  $('stage').setAttribute('aria-busy', !ready)
  for (const s of state.shots) if (s.seen) {
    s.result = judge(s.seen, state.where)
    for (const f of s.result.findings) f.key = keyOf(f)
    s.findings = s.result.findings.filter((f) => !isHidden(f, s))
  }
  result = ready ? state.shot.result : null
  if (state.image) marks()
  const all = result ? shown() : [], sure = all.filter(clear), rest = all.filter((f) => f.level === 'unsure')
  $('count').textContent = ready ? w.count(sure.length) : w.working
  $('found').textContent = ready ? w.texts(state.shot.seen.texts.filter((x) => x.text >= 0.4).length) + (sure.length ? '' : ` ${w.clear}`) : ''
  $('list').replaceChildren(...sure.map(item))
  $('rest').hidden = !rest.length
  $('rest-name').textContent = w.unsure(rest.length)
  $('rest-list').replaceChildren(...rest.map(item))
  $('undo').hidden = !state.hidden.length
  strip()
}

const lines = (findings) => {
  const w = t()
  return findings.filter(clear).map((f) => {
    const [title, words] = w.kinds[f.kind](f.facts), b = f.boxes[0]
    return `- ${title} (${w.levels[f.level]}, x ${Math.round(b.x)}, y ${Math.round(b.y)}): ${words}`
  }).join('\n')
}
const asText = () => (state.shots.length < 2 ? lines(shown()) : state.shots.filter((s) => s.findings.some(clear)).map((s) => `${s.name}\n${lines(s.findings)}`).join('\n\n'))

// ---- The report: one file that needs nothing else ----
let saving = false
async function save() {
  saving = true; show()
  try {
    const pages = []
    for (const s of state.shots) {
      const image = s === state.shot && state.image ? state.image : await pixels(s.file), full = document.createElement('canvas'), small = document.createElement('canvas')
      full.width = image.width; full.height = image.height
      full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width, image.height), 0, 0)
      const k = Math.min(1, 1600 / Math.max(image.width, image.height)), pen = small.getContext('2d'), findings = s.findings.filter(clear)
      small.width = Math.round(image.width * k); small.height = Math.round(image.height * k)
      pen.imageSmoothingQuality = 'high'
      pen.drawImage(full, 0, 0, small.width, small.height)
      drawMarks(pen, findings, k)
      pages.push({ name: s.name, src: small.toDataURL('image/jpeg', 0.85), findings })
    }
    const html = reportPage(pages, { w: t(), lang: state.lang, where: $('where').selectedOptions[0].textContent, date: new Date().toLocaleDateString(state.lang === 'zh' ? 'zh-TW' : 'en-GB', { dateStyle: 'long' }) })
    const a = make('a'), url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
    a.href = url; a.download = 'squintproof-report.html'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch { state.note = t().failed }
  saving = false; show()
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
  const b = state.box, { shot, image } = state
  from = null
  if (!b || b.w < 6 || b.h < 6) { state.box = null; return marks() }
  state.drawing = false
  let text = null
  try { text = await ask('box', image, b) } catch { /* said below */ }
  if (shot !== state.shot) return
  state.box = null
  state.note = text ? '' : t().noText
  if (text) {
    // It replaces whatever was found in the same place.
    const covers = (o) => o.x + o.w / 2 > text.x && o.x + o.w / 2 < text.x + text.w && o.y + o.h / 2 > text.y && o.y + o.h / 2 < text.y + text.h
    shot.seen.texts = [...shot.seen.texts.filter((o) => !covers(o)), text]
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
$('undo').addEventListener('click', () => { state.hidden = []; show() })
$('clear').addEventListener('click', () => { state.hidden = []; add([sample], true) })
$('save').addEventListener('click', save)
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(asText()); $('copy').textContent = t().copied; setTimeout(() => { $('copy').textContent = t().copy }, 1500) } catch { /* the list is on the page anyway */ }
})
$('file').addEventListener('change', (e) => { add(pictures([...e.target.files])); e.target.value = '' })
addEventListener('dragover', (e) => { e.preventDefault(); $('stage').classList.add('over') })
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('stage').classList.remove('over') })
addEventListener('drop', (e) => { e.preventDefault(); $('stage').classList.remove('over'); dropped(e.dataTransfer).then((files) => add(files)) })
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (f) add([Object.assign(new File([f], t().pasted(++state.pasted), { type: f.type }))]) })

show()
add([sample], true)
