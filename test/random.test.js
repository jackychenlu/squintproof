// Fresh random screens, with fonts and objects the text finder was not fitted on. "Very likely" has to keep its word.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomShot } from '../shots/art.js'
import { covered, label } from '../shots/judge.js'
import { levelOf, read } from '../src/check.js'

test('"very likely" text is nearly always text, and most text is found', () => {
  let right = 0, wrong = 0, found = 0, all = 0
  for (let seed = 50000; seed < 50016; seed++) {
    const shot = randomShot(seed, true), { texts } = read(shot.pixels())
    for (const t of texts) if (levelOf(t.text) === 'likely') { const l = label(t, shot.texts); if (l === 1) right++; else if (l === 0) wrong++ }
    for (const t of shot.texts) { all++; if (covered(t, texts) > 0.5) found++ }
  }
  assert.ok(right / (right + wrong) > 0.85, `${right} right, ${wrong} wrong`)
  assert.ok(found / all > 0.7, `${found} of ${all} found`)
})
