import { read, readBox } from './check.js'
onmessage = ({ data: { id, job, image, box } }) => {
  try { postMessage({ id, answer: job === 'box' ? readBox(image, box) : read(image) }) } catch (e) { postMessage({ id, error: String(e) }) }
}
