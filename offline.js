import {
  readFileSync as read,
  writeFileSync as write,
  readdirSync as ls,
} from 'node:fs'
import { build } from 'vite'
const file = (path) => read('dist/' + path, 'utf8')
const uri = (path, type) =>
  'data:' + type + ';base64,' + read('dist/' + path).toString('base64')
const assets = Object.fromEntries(
  ls('dist')
    .filter((f) => /\.(webp|glb)$/.test(f))
    .map((f) => [f, uri(f, f.endsWith('.glb') ? 'model/gltf-binary' : 'image/webp')]),
)
const css = file('assets/' + ls('dist/assets').find((f) => f.endsWith('.css')))
  .replaceAll(
    /url\(["']?\/(assets\/[^)"']+)["']?\)/g,
    (_, p) => 'url(' + uri(p, 'font/' + p.split('.').pop()) + ')',
  )
  .replaceAll('/sky.webp', assets['sky.webp'])
// The hosted app loads Tidebreak on demand. A standalone HTML file needs
// the entire module graph in one script, without any relative imports.
const { output } = await build({
  logLevel: 'error',
  build: { write: false, rolldownOptions: { output: { codeSplitting: false } } },
})
if (output.filter((item) => item.type === 'chunk').length !== 1)
  throw new Error('Unexpected external chunks in standalone build')
const js = output.find((item) => item.isEntry).code
const html = file('index.html')
  .replace(
    '<html',
    () => '<!-- ' + file('credits.txt').replaceAll('--', '- -') + ' -->\n<html',
  )
  .replace(/<link [^>]+>/g, '')
  .replace(/<script .*?<\/script>/, '')
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '</body>',
    () =>
      '<script>window.brAssets=' +
      JSON.stringify(assets) +
      '</script><script type="module">' +
      js +
      '</script></body>',
  )
write('Bratatat.html', html)
