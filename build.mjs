// Puts everything into one file, squintproof.html. With --serve it also shows it at http://localhost:8080.
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'

const here = (path) => new URL(path, import.meta.url).pathname
const bundle = async (entry, plugins = []) => (await build({ entryPoints: [here(entry)], bundle: true, minifySyntax: true, minifyWhitespace: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false, plugins })).outputFiles[0].text

export async function makePage() {
  const extra = { 'worker-code': await bundle('src/worker.js'), sample: `data:image/png;base64,${readFileSync(here('shots/demo.png')).toString('base64')}` }
  const inline = {
    name: 'inline',
    setup(b) {
      b.onResolve({ filter: /^(worker-code|sample)$/ }, ({ path }) => ({ path, namespace: 'inline' }))
      b.onLoad({ filter: /.*/, namespace: 'inline' }, ({ path }) => ({ contents: extra[path], loader: 'text' }))
    },
  }
  const script = (await bundle('src/page.js', [inline])).replaceAll('</script', '<\\/script')
  return readFileSync(here('src/index.html'), 'utf8').replace('<!-- script -->', () => `<script>\n${script}</script>`)
}

if (process.argv[1] === import.meta.filename) {
  const html = await makePage()
  writeFileSync(here('squintproof.html'), html)
  console.log(`squintproof.html, ${Math.round(html.length / 1024)} KB`)
  if (process.argv.includes('--serve')) {
    createServer(async (_, res) => res.setHeader('content-type', 'text/html; charset=utf-8').end(await makePage())).listen(8080, () => console.log('http://localhost:8080'))
  }
}
