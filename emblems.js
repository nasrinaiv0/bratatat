// Original, flat, two-tone glyphs. Use a common outline weight at phone sizes.
const frame = (path,size=24,cls='glyph',bounds=24) =>
 `<svg aria-hidden="true" class="${cls}" width="${size}" height="${size}" viewBox="0 0 ${bounds} ${bounds}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
const signs={
 Play:`<path fill="currentColor" stroke="none" opacity=".17" d="M7 5h10q3 0 4 6l1 5q0 6-5 2l-2-2H9l-2 2q-5 4-5-2l1-5q1-6 4-6Z"/><path d="M7.4 5h9.2q3.5 0 4.4 5.6l1 5.3c.6 3.7-2.6 4.8-4.7 2.6L15 16H9l-2.3 2.5C4.6 20.7 1.4 19.6 2 15.9l1-5.3Q3.9 5 7.4 5Z"/><path d="M6.2 10.6H10M8.1 8.7v3.8"/><path d="M15 11.8h.1M17.3 9.4h.1" stroke-width="2.6"/>`,
 Armory:`<path d="M8 7V5.6A1.6 1.6 0 0 1 9.6 4h4.8A1.6 1.6 0 0 1 16 5.6V7"/><rect x="2" y="7" width="20" height="13" rx="3.5" fill="currentColor" fill-opacity=".12"/><path d="M2 12h6m8 0h6M8 11v3m8-3v3M12 7v2"/>`,
 Ranks:`<path d="M6 4h12v4.5a6 6 0 0 1-12 0z" fill="currentColor" fill-opacity=".18"/><path d="M6 6H2v1a5.5 5.5 0 0 0 5.4 5.5M18 6h4v1a5.5 5.5 0 0 1-5.4 5.5M12 15v4m-4 1.5h8"/><path d="m12 6 .8 1.8 2 .2-1.5 1.4.4 2-1.7-1-1.7 1 .4-2L9.2 8l2-.2Z" fill="currentColor" stroke="none"/>`,
 gear:`<path d="M10 2.3h4l.7 2.4 2 .9 2.2-1.1 2.6 3.8-1.7 2V14l1.7 1.9-2.6 3.7-2.2-1.1-2 .9-.7 2.3h-4l-.8-2.3-2-.9L5 19.6l-2.5-3.7L4.1 14v-3.7L2.5 8.4 5 4.5l2.2 1.1 2-.9Z" fill="currentColor" fill-opacity=".1"/><circle cx="12" cy="12" r="3.5"/>`,
 adjust:`<path d="M3 6h4m5 0h9M3 12h10m5 0h3M3 18h3m5 0h10"/><path d="M7 6a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 0 0-4.6 0M13 12a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 0 0-4.6 0M6 18a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 0 0-4.6 0" fill="currentColor"/>`,
 wing:`<path d="M2 5h6m8 0h6M5 5v6m14-6v6M1.8 9l1.3 4h4m9.8 0h4l1.3-4M9 16l-2.5 3m8.5-3 2.5 3"/><rect x="7" y="9" width="10" height="8" rx="3.5" fill="currentColor" fill-opacity=".2"/><circle cx="12" cy="13" r="1.35" fill="currentColor" stroke="none"/>`,
 party:`<circle cx="9" cy="8" r="3.8" fill="currentColor" fill-opacity=".18"/><path d="M2 20v-1a6.9 5 0 0 1 14 0v1M16 4.6a3.6 3.6 0 0 1 0 7m2.5 2.7Q22 15 22 19v1"/>`,
 play:`<path fill="currentColor" stroke="none" d="M5 4.6Q5 .7 8.3 2.7L20 9.9q3.2 2.1 0 4.2L8.3 21.3Q5 23.3 5 19.4Z"/>`,
 down:`<path d="m6 9 6 6 6-6" stroke-width="2.8"/>`,
 next:`<path d="m9 5 7 7-7 7" stroke-width="2.65"/>`,
 prev:`<path d="m15 5-7 7 7 7" stroke-width="2.65"/>`,
 coin:`<path fill="#EF9823" stroke="none" d="M1 11v2a11 10 0 0 0 22 0v-2Z"/><circle cx="12" cy="11" r="10.8" fill="#FFD962" stroke="none"/><circle cx="12" cy="11" r="8.5" fill="#FFBB32" stroke="#FFE797" stroke-width="1.2"/><path d="m13.5 3.9-7 8.5h4.4l-.8 6 7.5-9h-4.9Z" fill="#813817" stroke="none"/>`,
}
export const sign=(id,size=22)=>frame(signs[id],size,'glyph '+id)
export function locationSign(d,camera){
 const bridge=`<circle cx="39" cy="14.5" r="8" stroke="none" fill="#FFD17B"/><path d="M5 32h46M17 37V14l2-5 2 5v23m15 0V19l1.6-4 1.7 4v18" stroke="#E9F7FF" stroke-width="2.8"/><path d="M6 29 17 14m4 1 10 14m-10-7 4 7m7.6 0 3.4-8m4 0 8 8" stroke="#B7EBFF" stroke-width="1.9"/><path d="M5 41q5-4 11 0t11 0 11 0 11 0m-38 6q4-3 9 0m11 0q5-3 10 0" stroke="#6EE4FF" stroke-width="2.5"/>`
 const city=`<path d="M4 42h47M9 37V21h10v16m5 0V11h12v26m5 0V24h6v13M30 11V6" stroke-width="3" stroke="#CAEEFF"/><path d="M29 17h2m-2 6h2m-2 6h2m-18-2h1m-1 5h1" stroke="#FFDA7D" stroke-width="2.6"/>`
 const lens=`<path d="M8 17v-6h10m20 0h10v6M8 39v6h10m20 0h10v-6" stroke="#BEFF84" stroke-width="3"/><circle cx="28" cy="28" r="13" stroke-width="3"/><circle cx="28" cy="28" r="6" fill="#B2E4FF" stroke="none"/>`
 const peak=`<circle cx="38" cy="18" r="9" stroke="none" fill="#FFCD67"/><path d="M4 42 20 12l12 21 6-7 14 16z" fill="#75EDBA" stroke="#15243F"/><path d="M13 25l7-13 7 13-7-4Z" stroke="none" fill="white"/>`
 return frame(camera?lens:d?.bridge?bridge:d?city:peak,46,'location-sign',56)
}
export function modeSign(id){
 const drone=`<g stroke="#1D1627" stroke-width="2.1" stroke-linejoin="round">
 <g fill="#FE9843"><path d="M17 24 4 16l1 11 9 9 6-1ZM39 24l13-8-1 11-9 9-6-1Z"/></g>
 <path d="M15 22 11 11l10 4 7 8 7-8 10-4-4 11" fill="#E7EBFB"/>
 <path d="M13 27 18 17l10-3 10 3 5 10-3 11-12 7-12-7Z" fill="#D5E1FF"/>
 <path d="m17 33 5-7h12l5 7-2 5-9 5-9-5Z" fill="#495270"/>
 <circle cx="28" cy="28" r="10" fill="#27223F"/><circle cx="28" cy="28" r="6" fill="#FF5832" stroke="#FF8A42"/><circle cx="27" cy="26.7" r="2.35" stroke="none" fill="#FFF8CE"/>
 <path d="M8 22l4 3m36-3-4 3" stroke-width="2.3" stroke="#FFF9CE"/></g>`
 const titan=`<g stroke="#221936" stroke-width="2.3"><path d="M18 21 9 18l-6 7v10l9 4 7-4h18l7 4 9-4V25l-6-7-9 3Z" fill="#FE8C37"/><path d="m14 18 6-8h16l6 8-1 16-8 12H23l-8-12Z" fill="#BDD0F6"/><path d="m17 19 11 4 11-4-4 13H21Z" fill="#2A2039"/><path d="m21 24 7 2 7-2M10 24l-2 7m38-7 2 7" stroke="#FFDA69" stroke-width="3"/><path d="M24 36h8l-2 7h-4Z" fill="#FF7025"/></g>`
 const duel=`<g stroke="#FFD789" stroke-width="4"><path d="M12 44 43 13m-8 1 8-1-1 8M10 33l13 13"/><path stroke="#ADEBFF" d="M44 44 13 13m8 1-8-1 1 8m32 12L33 46"/></g>`
 const scan=`<circle cx="28" cy="28" r="18" fill="#121A35" stroke="#BAEDFF" stroke-width="3"/><circle cx="28" cy="28" r="10" stroke="#84ECFF"/><circle cx="28" cy="28" r="4" fill="#E9FF8D" stroke="none"/><path d="M28 6v9m0 26v9M6 28h9m26 0h9" stroke-width="3" stroke="#E5FF8C"/>`
 const city=`<path d="M6 44V19l11-7v32m4 0V6h15v38m4 0V20h10v24" stroke="#193249" fill="#8bb7f7" stroke-width="3"/><path stroke="#313d6a" stroke-width="4" stroke-dasharray="3 4" d="M12 22v19m15-31v31m5-31v31m13-17v17"/><path d="M3 46h50M24 38l20-6-6 20-4-10Z" stroke="#2d3946" stroke-width="2.5" fill="#c2ff41"/>`
 return frame([drone,duel,scan,duel,scan,scan,titan,titan,city][id]||scan,52,'mode-sign',56)
}
