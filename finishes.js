// Color direction for each finish. The same palette follows the player into a match.
const hues = [
  0, 340, 230, 188, 7, 176, 147, 52, 98, 345, 23, 196, 173, 276, 265, 324, 224,
  156, 21, 268, 47, 175, 207, 262, 245, 181, 43, 84, 11, 220, 285, 24, 236, 311,
  15, 6, 155, 336, 194, 254, 189, 290,
]
const accents = [
  0, 25, 180, 271, 46, 320, 280, 208, 275, 190, 314, 238, 125, 200, 340, 180,
  30, 328, 145, 318, 288, 45, 172, 34, 331, 231, 14, 189, 290, 127, 188, 331,
  177, 43, 322, 48, 190, 24, 260, 326, 98, 57,
]
const originals = [271, 330, 25, 192, 355, 43, 89]
const motifs = [
  'repeating-linear-gradient(125deg, transparent 0 9%,#fff7 9% 10%, #0007 10% 13%,transparent 13% 21%)',
  'radial-gradient(circle at center,#fff8 0 15%, transparent 17%) 0 0 / 4% 8%',
  'repeating-radial-gradient(ellipse at 60% 180%, transparent 0 4%,#fff6 4% 5%,transparent 5% 7%)',
  'conic-gradient(from 40deg at 50% 42%,#fff8,transparent,#0009,#fff6,transparent,#fff7) 0 0 / 13% 26%',
  'repeating-linear-gradient(30deg, #fff4, transparent 4%, #0004 5%,transparent 12%)',
]
export function finish(base, skin) {
  const h = skin ? hues[skin] ?? 0 : originals[base]
  const accent = skin ? accents[skin] ?? 0 : [166,316,51,183,21,55,73][base]
  const filter = skin
    ? 'hue-rotate(' + (h - originals[base]) + 'deg) saturate(1.36)'
    : 'none'
  const povFilter = 'hue-rotate(' + (h - originals[0]) + 'deg)'
  const paint =
    motifs[skin % 5] +
    ', linear-gradient(' +
    (75 + (skin % 4) * 17) +
    'deg,hsl(' +
    h +
    ' 100% 62%),hsl(' +
    accent +
    ' 100% 67%) 36%,hsl(' +
    h +
    ' 100% 62%) 68%,hsl(' +
    accent +
    ' 100% 67%))'
  return { filter, povFilter, paint, h, accent }
}
const feathers = [
  'M235 98 8 4 51 70 152 98 69 88 113 127 188 130 123 143 166 165 236 138Z',
  'M234 94 167 6 164 54 78 23 124 83 39 57 72 120 186 143 122 159 197 169 235 125Z',
  'M237 87 158 12 182 75 25 42 97 95 52 124 174 134 133 166 224 149Z',
]
export function crest(g) {
  if (!g.skin || g.tier < 3) return ''
  const d = feathers[g.skin % 3]
  return `<svg class="crest" viewBox="0 0 260 180" aria-hidden="true">
 <path d="${d}" fill="#14132b" stroke="#10122a" stroke-width="10" stroke-linejoin="round"/>
 <path d="${d}" fill="hsl(${g.h} 85% 38%)" stroke="hsl(${g.accent} 95% 78%)" stroke-width="4"/>
 <path d="M218 106L65 49 125 100 74 85 146 127 198 127 143 150 218 134Z" fill="#171832"/>
 <path d="M202 108L83 59 152 108 116 100 173 124Z" fill="hsl(${g.accent} 100% 72%)"/>
 <path d="M192 107L110 74 162 104Z" fill="white"/>
 </svg>`
}
