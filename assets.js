// Decode only requested assets in the standalone download. Share one blob URL
// per file across views, including repeated visits to Tidebreak.
const urls = new Map()
export function asset(name, type = 'webp') {
  const key = name + '.' + type
  if (urls.has(key)) return urls.get(key)
  const data = window.brAssets?.[key]
  if (!data) return '/' + key
  const bytes = Uint8Array.from(atob(data.split(',')[1]), (c) => c.charCodeAt(0))
  const mime = type === 'glb' ? 'model/gltf-binary' : 'image/webp'
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
  urls.set(key, url)
  delete window.brAssets[key]
  return url
}
