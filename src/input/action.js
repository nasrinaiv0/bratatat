// Touch browsers can omit click for every contact after the first. Act on
// each down independently and reserve click for non-pointer activation.
export function bindAction(button, activate, signal) {
  const options = { signal }
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || button.disabled) return
    if (event.pointerType !== 'mouse') event.preventDefault()
    activate()
  }, options)
  button.addEventListener('click', event => {
    if (!event.detail && !event.pointerType && !button.disabled) activate()
  }, options)
}

// A primary tap can click the backdrop if a dialog appears before release.
// Let the browser finish that click. For secondary fingers, confirm on
// release inside the original button, even with implicit pointer capture.
export function bindMenuAction(button, activate, signal) {
  const options = { signal }
  let secondary
  button.addEventListener('pointerdown', () => { secondary = undefined }, options)
  button.addEventListener('click', event => {
    if (event.detail && secondary != null && event.pointerId === secondary) return
    if (!button.disabled) activate()
  }, options)
  button.addEventListener('pointerup', event => {
    if (event.pointerType !== 'touch' || event.isPrimary || button.disabled) return
    secondary = event.pointerId
    if (button.contains(button.ownerDocument.elementFromPoint(event.clientX, event.clientY))) activate()
  }, options)
}
