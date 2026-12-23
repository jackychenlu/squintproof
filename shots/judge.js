// Decides whether something the checker found is one of the texts that were really drawn.
const shared = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** 1 for a whole line or word of real text, 0 for something else, null for a part of a letter or half of each. */
export function label(line, texts) {
  let best = 0, match = null
  for (const t of texts) { const s = shared(line, t) / (line.w * line.h); if (s > best) { best = s; match = t } }
  if (best < 0.1) return 0
  return best > 0.7 && line.h > match.h * 0.5 && line.h < match.h * 1.5 ? 1 : null
}
/** How much of a drawn text is covered by what was found. */
export const covered = (text, lines) => Math.min(1, lines.reduce((t, l) => t + (l.h > text.h * 0.5 && l.h < text.h * 1.6 ? shared(text, l) : 0), 0) / (text.w * text.h))
