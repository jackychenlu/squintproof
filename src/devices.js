// Where the game is played. Sizes are in the phone's own points.
// Safe areas: useyourloaf.com's measured lists for iPhone 14, 16 and 17. Apple does not publish the size of the
// camera cut-outs, and Android phones all differ, so `hole` is a close drawing and not an exact one.
// `hole` is [width, height, distance from the top], in portrait, centred.
export const PHONES = {
  'iphone-17': { name: 'iPhone 17, 17 Pro, 16 Pro', size: [402, 874], ppi: 460, scale: 3, top: 62, bottom: 34, side: 62, under: 20, hole: [126, 37, 14] },
  'iphone-17-max': { name: 'iPhone 17 Pro Max, 16 Pro Max', size: [440, 956], ppi: 460, scale: 3, top: 62, bottom: 34, side: 62, under: 20, hole: [126, 37, 14] },
  'iphone-16': { name: 'iPhone 16, 15, 14 Pro', size: [393, 852], ppi: 460, scale: 3, top: 59, bottom: 34, side: 59, under: 21, hole: [126, 37, 11] },
  'iphone-14': { name: 'iPhone 14, 13, 12', size: [390, 844], ppi: 460, scale: 3, top: 47, bottom: 34, side: 47, under: 21, hole: [162, 33, 0] },
  'android-hole': { name: 'Android, camera hole', size: [412, 915], ppi: 420, scale: 2.625, top: 40, bottom: 24, side: 40, under: 24, hole: [30, 30, 8] },
  'phone-plain': { name: '', size: [375, 667], ppi: 326, scale: 2, top: 0, bottom: 0, side: 0, under: 0, hole: null },
}

/** What a screenshot of this size means on this screen: the smallest good text, and the parts a phone covers. */
export function screenFor(where, w, h) {
  const phone = PHONES[where]
  if (!phone) {
    // Xbox Accessibility Guideline 101: 26 px on a TV and 18 px on a monitor, at 1080p.
    return { smallest: ((where === 'tv' ? 26 : 18) * Math.min(h, Math.max(w, h) * 0.5625)) / 1080, holes: [], safe: null, stretched: false }
  }
  const short = Math.min(w, h), tall = h >= w, unit = short / phone.size[0]
  const dots = short / ((phone.size[0] * phone.scale) / phone.ppi) // dots per inch of this screenshot on this phone
  const stretched = Math.abs(Math.max(w, h) / short / (phone.size[1] / phone.size[0]) - 1) > 0.03
  const holes = []
  if (phone.hole) {
    const [a, b, off] = phone.hole.map((v) => v * unit)
    if (tall) holes.push({ x: (w - a) / 2, y: off, w: a, h: b })
    else holes.push({ x: off, y: (h - a) / 2, w: b, h: a }, { x: w - off - b, y: (h - a) / 2, w: b, h: a }) // the phone can be held either way round
  }
  const safe = tall
    ? { x: 0, y: phone.top * unit, w, h: h - (phone.top + phone.bottom) * unit }
    : { x: phone.side * unit, y: 0, w: w - 2 * phone.side * unit, h: h - phone.under * unit }
  // The same guideline: 18 px at 100 dots per inch, and in step with that above it.
  return { smallest: (18 * dots) / 100, holes, safe: phone.hole ? safe : null, stretched }
}
