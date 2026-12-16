// Package the real WebGL viewer, two offline Cycles portraits, and fallback
// frames into a standalone review file. Never import it from the game.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'
import { suitTextures } from '../../characters/operators.js'
import { roster, groups } from '../../characters/roster.js'

const folder = process.argv[2]
const frames = JSON.parse(readFileSync(join(folder, 'frames.json')))
const result = await build({
  logLevel: 'error',
  publicDir: false,
  build: {
    write: false,
    lib: { entry: 'characters/viewer.js', formats: ['iife'], name: 'Viewer' },
    minify: true,
  },
})
const { output } = Array.isArray(result) ? result[0] : result
const uri = (file, type = 'image/png') => 'data:' + type + ';base64,' + readFileSync(file).toString('base64')
const textures = {}
for (const file of new Set(roster.flatMap(suitTextures)))
  textures[file + '.webp'] = uri('public/' + file + '.webp', 'image/webp')

const values = {
  FONT1: uri(join(folder, 'heading.woff2'), 'font/woff2'),
  FONT2: uri(join(folder, 'name.woff2'), 'font/woff2'),
  TEXTURES: JSON.stringify(textures),
  VIEWER: output.find(i => i.isEntry).code.replace(/<\/script/gi, '<\\/script'),
  ROSTER: JSON.stringify(roster),
  GROUPS: JSON.stringify(groups),
  ART: JSON.stringify(frames.map(f => uri(join(folder, f.file)))),
  PORTRAITS: JSON.stringify({
    Bratatat: uri('art/validation/Bratatat-portrait.png'),
    Volt: uri('art/validation/Volt-studio.png'),
  }),
}
const credits = ['public/credits.txt', 'node_modules/three/LICENSE'].map(f => readFileSync(f, 'utf8'))
const html = readFileSync(new URL('show.html', import.meta.url), 'utf8')
  .replace(/@@([A-Z0-9]+)@@/g, (_, key) => values[key])
writeFileSync('dist/characters.html', html + '\n<!--' + credits.join('\n').replaceAll('--', '- -') + '-->\n')
