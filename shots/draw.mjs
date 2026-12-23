// Draws the known-good and known-bad screenshots into shots/*.png, and what is wrong with each into shots/answers.json.
import { writeFileSync } from 'node:fs'
import { BACKGROUNDS, DECOYS, NOTO_TC, random, Shot } from './art.js'

const answers = {}
function save(name, where, shot, problems = []) {
  writeFileSync(new URL(`./${name}.png`, import.meta.url), shot.canvas.toBuffer('image/png'))
  answers[name] = { where, size: [shot.w, shot.h], problems, texts: shot.texts.map(({ text, x, y, w, h, body }) => ({ text, x, y, w, h, body: Math.round(body) })) }
}
const UI = '"Rubik Bold"', PIXEL = '"Press Start 2P"'

function platformer(bad) {
  const s = new Shot(1920, 1080)
  BACKGROUNDS.hills(s, random(3))
  for (let i = 0; i < 9; i++) { s.rect(i * 230, 960, 200, 120, '#6b4226'); s.rect(i * 230, 940, 200, 28, '#3fae49') }
  DECOYS.hearts(s, { ...random(1), int: (a, b) => (b === 44 ? 44 : 5) }, 40, 34)
  DECOYS.coins(s, { ...random(1), int: () => 20 }, 760, 800)
  s.round(1560, 24, 330, 80, 14, '#10182b')
  s.write('SCORE 01250', 1590, 78, 40, UI, '#ffffff')
  if (bad) {
    s.write('Press jump twice to reach the ledge', 800, 640, 13, UI, '#ffffff', { outline: '#101010' })
    s.write('Checkpoint reached', 1250, 560, 44, UI, '#5fb0a0')
  } else {
    s.round(640, 590, 640, 76, 14, '#10182b'); s.write('Press jump twice', 960, 642, 40, UI, '#ffffff', { middle: true })
    s.round(700, 140, 520, 84, 14, '#10182b'); s.write('Checkpoint reached', 960, 198, 44, UI, '#ffe08a', { middle: true })
  }
  return s
}

function dialogue(bad) {
  const s = new Shot(1920, 1080)
  BACKGROUNDS.dungeon(s, { ...random(5), pick: (l) => l.at(-1) })
  DECOYS.runners(s, { ...random(2), int: (a, b) => (b === 60 ? 130 : b === 6 ? 2 : 210) }, 760, 420)
  s.round(200, 760, 1520, 260, 18, '#f4ead2', '#5b4630', 8)
  if (bad) {
    s.write('前方危險，鑰匙在城堡的寶箱裡', 260, 850, 19, NOTO_TC, '#2b2118')
    s.write('任意鍵繼續', 1480, 980, 40, NOTO_TC, '#d3c6a6')
  } else {
    s.write('前方危險小心任務', 260, 850, 46, NOTO_TC, '#2b2118')
    s.write('任意鍵繼續', 1440, 980, 42, NOTO_TC, '#6b2f16')
  }
  return s
}

function gems(bad) {
  const s = new Shot(1280, 720), r = random(8)
  s.rect(0, 0, 1280, 720, '#232a3b'); s.round(330, 90, 620, 590, 20, '#2f3950')
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
    const a = 360 + x * 96, b = 112 + y * 92, k = r.int(0, 2)
    s.round(a, b, 84, 84, 10, '#3b4763')
    if (k === 0) s.gem(a + 14, b + 14, 56, bad ? '#c8452f' : '#ff9f1c')
    else if (k === 1) bad ? s.gem(a + 14, b + 14, 56, '#7f7a16') : s.disc(a + 42, b + 42, 27, '#4cc9f0')
    else s.heart(a + 14, b + 14, 56, '#f1f5ff')
  }
  s.write('Match three', 40, 70, 40, UI, '#ffffff')
  s.write('Moves 12', 1040, 70, 40, UI, '#ffffff')
  return s
}

function phone(bad) {
  const s = new Shot(1206, 2622)
  BACKGROUNDS.hills(s, random(12))
  s.round(60, 2000, 1086, 260, 40, '#fff7e6')
  s.write('Tap to jump', 603, 2160, 110, UI, '#40210f', { middle: true })
  if (bad) {
    s.write('SCORE 940', 603, 140, 100, UI, '#ffffff', { middle: true, outline: '#141414', outlineWidth: 8 })
    s.write('Settings', 80, 2590, 100, UI, '#ffffff', { outline: '#141414', outlineWidth: 8 })
  } else {
    s.write('SCORE 940', 603, 360, 100, UI, '#ffffff', { middle: true, outline: '#141414', outlineWidth: 8 })
    s.write('Settings', 80, 2450, 100, UI, '#ffffff', { outline: '#141414', outlineWidth: 8 })
  }
  return s
}

function shooter(bad) {
  const s = new Shot(1920, 1080), r = random(21)
  BACKGROUNDS.space(s, r)
  for (let i = 0; i < 7; i++) s.shape([[500 + i * 150, 300], [560 + i * 150, 420], [500 + i * 150, 395], [440 + i * 150, 420]], '#9aa7bd')
  s.round(40, 940, 460, 100, 12, '#0a0d16')
  s.write('Hull 84/100', 70, 1008, 48, UI, bad ? '#e01414' : '#7fe0ff')
  s.round(1440, 940, 440, 100, 12, '#0a0d16')
  s.write('Ammo 30', 1500, 1008, 48, UI, '#ffffff')
  return s
}

/** Nothing here is text, but a lot of it comes in rows. */
function decoration() {
  const s = new Shot(1280, 720), r = random(33)
  BACKGROUNDS.city(s, r)
  DECOYS.fence(s, r, 60, 620); DECOYS.hearts(s, r, 40, 30); DECOYS.slots(s, r, 460, 610); DECOYS.runners(s, r, 700, 500); DECOYS.arrows(s, r, 980, 60); DECOYS.coins(s, r, 300, 240)
  return s
}

/** The screenshot that the page opens with. It has four planted problems. */
function demo() {
  const s = new Shot(1280, 720), r = random(3)
  BACKGROUNDS.hills(s, r)
  for (let i = 0; i < 7; i++) { s.rect(i * 200, 640, 176, 80, '#6b4226'); s.rect(i * 200, 624, 176, 20, '#3fae49') }
  s.round(24, 20, 330, 64, 12, '#0a0d16'); s.write('Hull 84/100', 44, 63, 36, UI, '#e01414')
  s.round(1000, 20, 256, 64, 12, '#0a0d16'); s.write('SCORE 940', 1020, 63, 36, UI, '#ffffff')
  s.write('Hold the jump button to float over the gap', 480, 420, 11, UI, '#ffffff', { outline: '#101010' })
  s.round(400, 150, 480, 84, 14, '#e8dcc0'); s.write('Checkpoint reached', 640, 207, 42, UI, '#c4b48c', { middle: true })
  for (let i = 0; i < 6; i++) s.gem(380 + i * 92, 540, 48, i % 2 ? '#7f7a16' : '#c8452f')
  return s
}

save('demo', 'pc', demo(), [{ kind: 'blind-text', text: 'Hull 84/100' }, { kind: 'size', text: 'Hold the jump button to float over the gap' }, { kind: 'contrast', text: 'Checkpoint reached' }, { kind: 'twins', views: ['deutan'] }])
save('platformer-good', 'pc', platformer(false))
save('platformer-bad', 'pc', platformer(true), [{ kind: 'size', text: 'Press jump twice to reach the ledge' }, { kind: 'contrast', text: 'Checkpoint reached' }])
save('dialogue-good', 'tv', dialogue(false))
save('dialogue-bad', 'tv', dialogue(true), [{ kind: 'size', text: '前方危險，鑰匙在城堡的寶箱裡' }, { kind: 'contrast', text: '任意鍵繼續' }])
save('gems-good', 'pc', gems(false))
save('gems-bad', 'pc', gems(true), [{ kind: 'twins', views: ['deutan'] }])
save('phone-good', 'iphone-17', phone(false))
save('phone-bad', 'iphone-17', phone(true), [{ kind: 'covered', text: 'SCORE 940' }, { kind: 'edge', text: 'Settings' }])
save('shooter-good', 'pc', shooter(false))
save('shooter-bad', 'pc', shooter(true), [{ kind: 'blind-text', text: 'Hull 84/100' }])
save('decoration', 'pc', decoration())
writeFileSync(new URL('./answers.json', import.meta.url), JSON.stringify(answers, null, 1) + '\n')
