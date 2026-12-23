import { createCanvas, loadImage } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'

export const ANSWERS = JSON.parse(readFileSync(new URL('../shots/answers.json', import.meta.url), 'utf8'))
export const path = (name) => new URL(`../shots/${name}.png`, import.meta.url).pathname
export async function picture(name) {
  const img = await loadImage(path(name)), c = createCanvas(img.width, img.height), pen = c.getContext('2d')
  pen.drawImage(img, 0, 0)
  return pen.getImageData(0, 0, img.width, img.height)
}
export const centre = (b, t) => t.x + t.w / 2 > b.x && t.x + t.w / 2 < b.x + b.w && t.y + t.h / 2 > b.y && t.y + t.h / 2 < b.y + b.h
