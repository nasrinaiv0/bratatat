import { asset } from '../assets.js'
import { groups, roster } from './roster.js'

// Share only the lobby model. Weapons, pilots, currency and graphics belong
// to their respective games. Honour an existing Arcade pick on first launch.
export function selectedCharacter(previous) {
  try {
    const name = localStorage.getItem('bratatatCharacter')
    if (roster.includes(name)) return name
    previous ??= JSON.parse(localStorage.getItem('bratatatArcade'))?.character
  } catch { /* Private browsing or an invalid save. */ }
  return roster.includes(previous) ? previous : roster[0]
}

export function rememberCharacter(name) {
  try {
    localStorage.setItem('bratatatCharacter', name)
  } catch { /* Keep the selection in this lobby for the session. */ }
}

// The featured hero has his own turnaround. The other twenty portraits
// occupy the cells of a 5 × 4 sheet in roster order.
export function portrait(id) {
  const tile = id - 1
  const position = id ? `background-position:${tile % 5 * 25}% ${Math.floor(tile / 5) * 100 / 3}%` : ''
  return `<i aria-hidden="true" class="character-art${id ? '' : ' featured'}"
    style="background-image:url('${asset(id ? 'portraits' : 'bratatat')}');${position}"></i>`
}

export function openRoster(dialog, pop, selected) {
  const sections = { [`All ${roster.length}`]: roster, ...groups }
  const filters = Object.keys(sections).map((title, i) =>
    `<button aria-pressed="${i === 0}">${title}</button>`).join('')
  const cards = roster.map((name, id) =>
    `<button data-a="character:${id}" aria-pressed="${name === selected}">${portrait(id)}${name}</button>`).join('')
  pop('roster', 'Characters', `
    <div class="character-filters" role="group" aria-label="Filter characters">${filters}</div>
    <div class="roster">${cards}</div>`)

  const options = dialog.querySelectorAll('.character-filters button')
  const buttons = dialog.querySelectorAll('.roster button')
  options.forEach((option, index) => {
    option.onclick = () => {
      const names = Object.values(sections)[index]
      options.forEach(item => item.setAttribute('aria-pressed', item === option))
      buttons.forEach((button, id) => { button.hidden = !names.includes(roster[id]) })
    }
  })
}
