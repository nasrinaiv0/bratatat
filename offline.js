import {
  readFileSync as read,
  writeFileSync as write,
  readdirSync as ls,
} from 'node:fs'
const file = (path) => read('dist/' + path, 'utf8')
const uri = (path, type) =>
  'data:' + type + ';base64,' + read('dist/' + path).toString('base64')
const assets = Object.fromEntries(
  ls('dist')
    .filter((f) => f.endsWith('.webp'))
    .map((f) => [f.split('.')[0], uri(f, 'image/webp')]),
)
const models=Object.fromEntries(ls('dist/world',{recursive:true}).filter(name=>name.endsWith('.glb')||name.endsWith('.webp')||name.endsWith('.mp4')).map(name=>[name,read('dist/world/'+name).toString('base64')]))
const css = file('assets/' + ls('dist/assets').find((f) => f.endsWith('.css')))
  .replaceAll(
    /url\(["']?\/(assets\/[^)"']+)["']?\)/g,
    (_, p) => 'url(' + uri(p, 'font/' + p.split('.').pop()) + ')',
  )
  .replaceAll('/sky.webp', assets.sky)
const js = file('assets/' + ls('dist/assets').find((f) => f.endsWith('.js')))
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
      '<script>window.brWorld='+JSON.stringify(models)+';window.brAssets=' +
      JSON.stringify(assets) +
      '</script><script type="module">' +
      js +
      '</script></body>',
  )
write('Bratatat.html', html)
