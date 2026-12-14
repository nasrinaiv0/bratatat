// Reload to release the old scene, renderer and input handlers. Preserve
// the current path for standalone files, native shells and installed PWAs.
export function openLobby(mode) {
  const url = new URL(location.href)
  url.hash = ''
  if (mode) url.searchParams.set('mode', mode)
  else url.searchParams.delete('mode')
  location.assign(url.href)
}
