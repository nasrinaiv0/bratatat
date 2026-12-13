// Share one object URL per embedded image, even across the full armory grid.
const images = {}
for (const [name, data] of Object.entries(window.brAssets || {})) {
  const bytes = Uint8Array.from(atob(data.split(',')[1]), (c) =>
    c.charCodeAt(0),
  )
  images[name] = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }))
}
export const asset = (name) => images[name] || '/' + name + '.webp'
