// Several screenshots at once: what they have in common, and the report about all of them.

const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
const inOnePlace = (a, b) => { const both = overlap(a, b); return both > 0.5 * (a.w * a.h + b.w * b.h - both) }
const alike = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 48)

/** Is this the same problem on two screenshots, such as a score that is always in the same corner? */
export function sameFinding(a, sizeA, b, sizeB) {
  if (a.kind !== b.kind || sizeA.width !== sizeB.width || sizeA.height !== sizeB.height) return false
  if (a.kind === 'twins') return (alike(a.facts.a, b.facts.a) && alike(a.facts.b, b.facts.b)) || (alike(a.facts.a, b.facts.b) && alike(a.facts.b, b.facts.a))
  return inOnePlace(a.boxes[0], b.boxes[0]) && (!a.facts.ink || alike(a.facts.ink, b.facts.ink))
}

/** The other screenshots that show the same problem. Each shot has { seen, findings }. */
export const elsewhere = (finding, shot, shots) => shots.filter((s) => s !== shot && s.findings.some((f) => sameFinding(finding, shot.seen, f, s.seen)))

const safe = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** One file with every screenshot and what was found on it, to send to someone else. `src` is the marked picture. */
export function reportPage(pages, { w, lang, where, date }) {
  const parts = pages.map(({ name, src, findings }) => `<section>
<h2>${safe(name)}</h2>
<img src="${safe(src)}" alt="${safe(name)}">
${findings.length ? `<ol>${findings.map((f) => {
    const [title, words] = w.kinds[f.kind](f.facts)
    return `<li><strong>${safe(title)}</strong> <span>${safe(w.levels[f.level])}</span><br>${safe(words)}${f.doubts.length ? `<br><small>${safe(f.doubts.map((d) => w.doubts[d]).join(lang === 'zh' ? '' : ' '))}</small>` : ''}</li>`
  }).join('\n')}</ol>` : `<p>${safe(w.count(0))}</p>`}
</section>`)
  return `<!DOCTYPE html>
<html lang="${lang === 'zh' ? 'zh-Hant' : 'en'}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>Squintproof</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,"PingFang TC","Microsoft JhengHei",sans-serif;max-width:1000px;margin:auto;padding:24px 20px 60px}h1{font-size:28px}h2{font-size:20px;margin:40px 0 8px;overflow-wrap:anywhere}img{display:block;max-width:100%;max-height:85vh}li{margin:10px 0}li span{font-size:14px;font-weight:700;margin-left:8px}small,.facts{opacity:.75}section{break-inside:avoid}</style>
<h1>${safe(w.total(pages.filter((p) => p.findings.length).length, pages.length))}</h1>
<p class="facts">Squintproof · ${safe(where)} · ${safe(date)}</p>
<p>${safe(w.clear)}</p>
${parts.join('\n')}
</html>
`
}

/** Numbered boxes on a picture, for the report. Every box has a dark and a light line, so it shows on anything. */
export function drawMarks(pen, findings, scale) {
  const line = Math.max(2, pen.canvas.width / 400), font = Math.round(line * 7)
  pen.font = `700 ${font}px system-ui, sans-serif`
  pen.textBaseline = 'middle'; pen.textAlign = 'center'
  findings.forEach((f, i) => f.boxes.forEach((b, k) => {
    const pad = line * 2, x = b.x * scale - pad, y = b.y * scale - pad, w = b.w * scale + 2 * pad, h = b.h * scale + 2 * pad
    pen.setLineDash(f.level === 'likely' ? [] : [line * 4, line * 2])
    pen.lineWidth = line * 2; pen.strokeStyle = '#101211'; pen.strokeRect(x, y, w, h)
    pen.lineWidth = line; pen.strokeStyle = f.level === 'likely' ? '#ff6b57' : '#4fc878'; pen.strokeRect(x, y, w, h)
    if (k) return
    const size = font * 1.5, left = Math.max(0, Math.min(pen.canvas.width - size, x - size / 2)), top = Math.max(0, y - size / 2)
    pen.fillStyle = '#101211'; pen.fillRect(left, top, size, size)
    pen.fillStyle = '#fff'; pen.fillText(String(i + 1), left + size / 2, top + size / 2)
  }))
}
