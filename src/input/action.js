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
