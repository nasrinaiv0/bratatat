// Keep settings in the same local save as the lobby. Only use known labels
// from the catalog when generating the menu or accepting an older save.
export const emotes = ['Wave', 'Salute', 'Point', 'Clap', 'Taunt', 'Victory', 'Dance', 'Laugh']
const commands = [
  ['KeyE','Interact'], ['KeyF','Equip'], ['KeyV','Tag'], ['KeyR','Recharge'],
  ['KeyX','Focus'], ['KeyG','Emotes'], ['KeyC','Crouch'], ['KeyZ','Prone'], ['KeyQ','Survey'],
]
const codes = commands.map(([code]) => code)
function order(saved, allowed) {
  return Array.isArray(saved) && saved.length === allowed.length &&
    allowed.every(item => saved.includes(item)) ? saved : [...allowed]
}

export function restoreControls(state) {
  state.emotes = order(state.emotes,emotes)
  state.bindings = order(state.bindings,codes)
  if (!Number.isInteger(state.fov) || state.fov < 45 || state.fov > 82) state.fov = 53
  if (!Number.isInteger(state.sensitivity) || state.sensitivity < 25 || state.sensitivity > 200)
    state.sensitivity = 100
}

export function remap(code, state) {
  return codes[state.bindings.indexOf(code)] ?? code
}

export function controlOptions(state) {
  const select = (key, i, title, choices) =>
    `<label>${title}<select data-option="${key}" data-slot="${i}">${choices.map(value =>
      `<option value="${value}" ${state[key][i] === value ? 'selected' : ''}>${value.replace(/^Key/,'')}</option>`
    ).join('')}</select></label>`
  return `<details class="pilot"><summary>Tidebreak controls</summary>
    <label class="pilot-range">Field of view<input data-option="fov" type="range" min="45" max="82" value="${state.fov}"><span>${state.fov}°</span></label>
    <label class="pilot-range">Sensitivity<input data-option="sensitivity" type="range" min="25" max="200" value="${state.sensitivity}"><span>${state.sensitivity}%</span></label>
    <h3>Action keys</h3><div>${commands.map(([,title],i) => select('bindings',i,title,codes)).join('')}</div>
    <h3>Emote wheel</h3><div>${emotes.map((_,i) => select('emotes',i,'Slot ' + (i+1),emotes)).join('')}</div>
    </details>`
}

export function changeControl(el, state) {
  const key = el.dataset.option
  if (key === 'fov' || key === 'sensitivity') {
    state[key] = Number(el.value)
    el.nextElementSibling.textContent = el.value + (key === 'fov' ? '°' : '%')
  } else if (key === 'bindings' || key === 'emotes') {
    // Exchange occupied slots so no action becomes unreachable.
    const list = state[key], index = Number(el.dataset.slot), previous = list.indexOf(el.value)
    const sibling = el.closest('details').querySelector(`[data-option="${key}"][data-slot="${previous}"]`)
    sibling.value = list[previous] = list[index]
    list[index] = el.value
  }
}
