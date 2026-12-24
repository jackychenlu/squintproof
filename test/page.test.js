// The finished page in real Chromium: it checks what the page does, that it stays offline and that it fits a phone.
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'
import { makePage } from '../build.mjs'
import { path } from './pictures.js'

let browser, page
const errors = [], requests = []
const ready = () => page.waitForFunction(() => document.querySelector('#stage').getAttribute('aria-busy') === 'false', { timeout: 30000 })
const titles = () => page.$$eval('#list .head strong', (list) => list.map((e) => e.textContent))
const words = (id) => page.$eval(id, (e) => e.textContent)
async function open(...names) {
  await (await page.$('#file')).uploadFile(...names.map((n) => (n.includes('/') ? n : path(n))))
  await page.waitForFunction(() => document.querySelector('#sample').hidden)
  await done()
}
const done = async () => { await ready(); await page.waitForFunction(() => !document.querySelector('#save').disabled, { timeout: 60000 }) }
const badges = () => page.$$eval('#strip .badge', (list) => list.map((e) => e.textContent))
const pick = async (i) => { await page.evaluate((i) => document.querySelectorAll('#strip .shot')[i].click(), i); await ready() }
/** A picture of the page itself, for people to look at. */
const keep = async (name) => { if (process.env.LOOKS) await page.screenshot({ path: join(process.env.LOOKS, `${name}.png`), fullPage: true }) }

before(async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'squintproof-')), 'index.html')
  writeFileSync(file, await makePage())
  browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: 'shell' })
  page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => requests.push(r.url()))
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto(pathToFileURL(file).href)
  await ready()
})
after(() => browser?.close())

test('squintproof.html is up to date with the source', async () => {
  assert.ok(readFileSync(new URL('../squintproof.html', import.meta.url), 'utf8') === await makePage(), 'run npm run build')
})

test('it opens with the example and its four problems', async () => {
  assert.deepEqual((await titles()).sort(), ['Colour-blind players lose this text', 'Same shape, and colours that look alike', 'Text is too faint', 'Text is too small'])
  assert.equal(await words('#count'), '4 things to look at')
  assert.equal(await page.$$eval('#marks .mark', (m) => m.length), 9)
})

test('findings can be hidden and brought back', async () => {
  await page.click('#list .hide')
  assert.equal(await words('#count'), '3 things to look at')
  await page.click('#undo')
  assert.equal(await words('#count'), '4 things to look at')
})

test('a finding and its mark light up together', async () => {
  await page.click('#list .finding')
  assert.equal(await page.$$eval('#marks .chosen', (m) => m.length), 1)
  await page.click('#list .finding')
  assert.equal(await page.$$eval('#marks .chosen', (m) => m.length), 0)
})

test('it shows the picture as colour-blind players see it', async () => {
  const pixel = () => page.$eval('#picture', (c) => [...c.getContext('2d').getImageData(404, 563, 1, 1).data])
  const plain = await pixel()
  await page.select('#eyes', 'deutan')
  assert.notDeepEqual(await pixel(), plain)
  await page.select('#eyes', 'none')
  assert.deepEqual(await pixel(), plain)
})

test('text marked by hand is measured, and an empty box says so', async () => {
  const drag = async (a, b, c, d) => {
    await page.click('#draw')
    const r = await page.$eval('#marks', (m) => { const v = m.getBoundingClientRect(); return { x: v.x, y: v.y, k: v.width / 1280 } })
    await page.mouse.move(r.x + a * r.k, r.y + b * r.k); await page.mouse.down(); await page.mouse.move(r.x + c * r.k, r.y + d * r.k, { steps: 4 }); await page.mouse.up()
    await page.waitForFunction(() => !document.querySelector('#marks .mine'))
  }
  await drag(1012, 28, 1236, 74)
  assert.match(await words('#found'), /Text found: 4\./)
  await drag(700, 100, 900, 140)
  assert.match(await words('#note'), /could not make out any text/)
})

test('a phone screenshot shows what the camera covers, in Chinese too', async () => {
  await open('phone-bad')
  await page.select('#where', 'iphone-17')
  assert.ok((await titles()).includes('The phone camera covers this text'))
  assert.equal(await page.$$eval('#marks .hole', (m) => m.length), 1)
  await page.click('#lang')
  assert.ok((await titles()).includes('手機鏡頭會擋住這段字'))
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'zh-Hant')
  await page.click('#lang')
  await page.select('#where', 'pc')
  assert.ok(!(await titles()).includes('The phone camera covers this text'))
})

test('a file that is not a picture gets a plain answer', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'squintproof-')), 'notes.png')
  writeFileSync(file, 'not a picture')
  await (await page.$('#file')).uploadFile(file)
  await page.waitForFunction(() => /could not be opened/.test(document.querySelector('#note').textContent))
})

test('several screenshots are looked at one after the other, and share what they have in common', async () => {
  await open('gems-bad', 'gems-good', 'platformer-bad')
  // The one from the test before is still there.
  const all = await page.$$eval('#strip .name', (l) => l.map((e) => e.textContent))
  assert.deepEqual(all, ['phone-bad.png', 'gems-bad.png', 'gems-good.png', 'platformer-bad.png'])
  await page.click('#strip .drop')
  await done()
  assert.equal((await badges()).length, 3)
  assert.equal((await badges())[1], '✓')
  assert.match(await words('#total'), /^2 of 3 screenshots/)
  assert.equal(await page.$eval('#strip [aria-current=true] .name', (e) => e.textContent), 'gems-bad.png')
  await keep('several')
  await pick(2)
  const third = await titles()
  await pick(0)
  assert.notDeepEqual(await titles(), third)
  // A copy of the same screen shows the same problems.
  const copy = join(mkdtempSync(join(tmpdir(), 'squintproof-')), 'level-2.png')
  writeFileSync(copy, readFileSync(path('gems-bad')))
  await open(copy)
  assert.equal(await page.$eval('#list .also', (e) => e.textContent), 'Also on 1 other screenshot.')
  const before = await badges()
  assert.equal(before[0], before[3])
  await page.click('#list .hide')
  let now = await badges()
  assert.notEqual(now[0], now[3], 'hides it on this one only')
  await page.click('#undo')
  await page.click('#list .hides .hide:nth-child(2)')
  now = await badges()
  assert.equal(now[0], now[3], 'hides it on both')
  assert.notEqual(now[0], before[0])
  await page.click('#undo')
})

test('the report holds every screenshot, with its problems, and needs nothing else', async () => {
  const report = await page.evaluate(() => new Promise((ok) => {
    const real = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () { HTMLAnchorElement.prototype.click = real; ok([this.download, this.href]) }
    document.querySelector('#save').click()
  }))
  assert.equal(report[0], 'squintproof-report.html')
  const other = await browser.newPage()
  await other.setViewport({ width: 1000, height: 800 })
  await other.goto(report[1])
  assert.deepEqual(await other.$$eval('h2', (l) => l.map((e) => e.textContent)), ['gems-bad.png', 'gems-good.png', 'platformer-bad.png', 'level-2.png'])
  assert.ok(await other.$$eval('img', (l) => l.every((i) => i.complete && i.naturalWidth > 600)))
  assert.ok((await other.$$('li')).length >= 3)
  if (process.env.LOOKS) await other.screenshot({ path: join(process.env.LOOKS, 'report.png'), fullPage: true })
  await other.close()
})

test('files that are not pictures are left out, and named when they only look like one', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'squintproof-'))
  writeFileSync(join(dir, 'readme.txt'), 'hello')
  writeFileSync(join(dir, 'broken.png'), 'not a picture')
  const n = (await badges()).length
  await open(join(dir, 'readme.txt'), join(dir, 'broken.png'), 'dialogue-good')
  assert.equal((await badges()).length, n + 1)
  assert.match(await words('#note'), /broken\.png/)
  assert.doesNotMatch(await words('#note'), /readme/)
  await page.click('#clear')
  await page.waitForFunction(() => !document.querySelector('#sample').hidden)
  await done()
  assert.equal(await words('#count'), '4 things to look at')
  await open('gems-bad', 'gems-good')
})

test('nothing is wider than a small phone, in either language', async () => {
  await page.setViewport({ width: 360, height: 740 })
  for (let i = 0; i < 2; i++) { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360); await keep(`phone-${i}`); await page.click('#lang') }
  await page.setViewport({ width: 1280, height: 900 })
})

test('the page stays offline, even when its own code tries to connect', async () => {
  assert.deepEqual(requests.filter((u) => !/^(file|data|blob):/.test(u)), [])
  const tried = await page.evaluate(async () => {
    const no = (p) => p.then(() => 'sent', () => 'blocked')
    return [await no(fetch('https://example.com/')), await no(new Promise((ok, bad) => { const i = new Image(); i.onload = ok; i.onerror = bad; i.src = 'https://example.com/a.png' })), navigator.sendBeacon('https://example.com/', 'x')]
  })
  assert.deepEqual(tried.slice(0, 2), ['blocked', 'blocked'])
  assert.deepEqual(errors, [])
})
