// Native decoding avoids constructing a JS array of individual characters.
// Older WebViews can fill the typed buffer directly from a binary string.
export function decodeBytes(base64) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(base64)
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

// Lobby models are procedural. Load the glTF parser and Meshopt WASM only
// when the city or a camera match needs a compressed game asset.
let loader
export async function parseScene(bytes) {
  if (!loader) {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/libs/meshopt_decoder.module.js'),
    ])
    loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  }
  return (await loader.parseAsync(bytes, '')).scene
}

// Decode only requested assets in the standalone download. Share one blob URL
// per file across views, including repeated visits to Tidebreak.
const urls = new Map()
export function asset(name, type = 'webp') {
  const key = name + '.' + type
  if (urls.has(key)) return urls.get(key)
  const data = window.brAssets?.[key]
  if (!data) return '/' + key
  const bytes = decodeBytes(data.slice(data.indexOf(',') + 1))
  const mime = type === 'glb' ? 'model/gltf-binary' : 'image/webp'
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
  urls.set(key, url)
  delete window.brAssets[key]
  return url
}
