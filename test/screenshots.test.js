// The known-good and known-bad screenshots: every planted problem is found in its place, and nothing else is called very likely.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { judge, read } from '../src/check.js'
import { ANSWERS, centre, picture } from './pictures.js'

for (const [name, answer] of Object.entries(ANSWERS)) {
  test(name, async () => {
    const seen = read(await picture(name)), { findings } = judge(seen, answer.where)
    const say = findings.map((f) => `${f.kind} ${f.level} at ${f.boxes[0].x},${f.boxes[0].y}`).join('; ')
    const expected = new Set()
    for (const p of answer.problems) {
      const place = answer.texts.find((t) => t.text === p.text)
      const hit = findings.find((f) => f.kind === p.kind && f.level !== 'unsure' && (place ? centre(f.boxes[0], place) : p.views.every((v) => f.facts.views.includes(v))))
      assert.ok(hit, `missed ${p.kind} "${p.text ?? ''}", found: ${say}`)
      expected.add(hit)
    }
    const extra = findings.filter((f) => f.level === 'likely' && !expected.has(f))
    assert.deepEqual(extra, [], `called very likely by mistake: ${say}`)
    // Every line of text on these clean screens is found, with its true size inside the measured range.
    for (const t of answer.texts) {
      const line = seen.texts.find((l) => l.text > 0.4 && centre(l, t))
      assert.ok(line, `did not find "${t.text}"`)
      assert.ok(t.body >= line.size[0] - 2 && t.body <= line.size[1] + 2, `"${t.text}" is ${t.body} px, measured ${line.size}`)
      assert.ok(line.w > t.w * 0.85, `only part of "${t.text}" was found`)
    }
    if (!answer.texts.length) assert.deepEqual(seen.texts.filter((l) => l.text >= 0.4), [])
  })
}
