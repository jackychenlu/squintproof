// Colours: luminance and contrast as WCAG defines them, a distance that follows the eye, and colour-blind views.
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})

export const luminance = (r, g, b) => 0.2126 * LINEAR[r] + 0.7152 * LINEAR[g] + 0.0722 * LINEAR[b]
const linearLuminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
export const linear = ([r, g, b]) => [LINEAR[r], LINEAR[g], LINEAR[b]]
export const contrast = (a, b) => ratio(luminance(...a), luminance(...b))

// Full colour blindness, from Machado, Oliveira and Fernandes (2009). The matrices work on linear light.
const VIEWS = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
}
export const VIEW_NAMES = Object.keys(VIEWS)

const clamp = (x) => Math.min(1, Math.max(0, x))
export function seen(view, lin) {
  const m = VIEWS[view], [r, g, b] = lin
  return [clamp(m[0] * r + m[1] * g + m[2] * b), clamp(m[3] * r + m[4] * g + m[5] * b), clamp(m[6] * r + m[7] * g + m[8] * b)]
}
export const contrastSeen = (view, a, b) => ratio(linearLuminance(seen(view, linear(a))), linearLuminance(seen(view, linear(b))))

// OKLab, from linear light. A distance of 0.02 is about the smallest step people notice side by side.
export function oklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
export const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const distance = (a, b) => apart(oklab(linear(a)), oklab(linear(b)))
export const distanceSeen = (view, a, b) => apart(oklab(seen(view, linear(a))), oklab(seen(view, linear(b))))

const encode = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))
/** Repaints RGBA pixels in place, the way someone with this kind of colour blindness sees them. */
export function repaint(view, data) {
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = seen(view, [LINEAR[data[i]], LINEAR[data[i + 1]], LINEAR[data[i + 2]]])
    data[i] = encode(r); data[i + 1] = encode(g); data[i + 2] = encode(b)
  }
  return data
}
export const hex = (rgb) => '#' + rgb.map((c) => c.toString(16).padStart(2, '0')).join('')
