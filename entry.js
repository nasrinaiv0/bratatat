import '@fontsource/exo-2/latin-900-italic.css'
import '@fontsource/exo-2/latin-800.css'
import './fonts.css'
import { asset } from './assets.js'
import party from './src/ar/party.css?inline'
import urban from './src/world/urban.css?inline'
import armory from './armory.css?inline'
import settings from './settings.css?inline'
import lobby from './style.css?inline'
import combat from './combat.css?inline'
import arcade from './arcade/style.css?inline'
import tide from './tide/game.css?inline'
import movement from './arcade/movement.css?inline'

// Both games own the same viewport. Install only the selected game's styles
// and event listeners, including in the single-file, offline distribution.
const mode = new URLSearchParams(location.search).get('mode')
const classic = mode === 'arcade' || mode === 'tidebreak'
const style = document.createElement('style')
style.textContent = (classic ? [arcade, tide, movement] :
  [party, urban, armory, settings, lobby, combat]).join('\n')
document.documentElement.style.setProperty('--game-sky', 'url("' + asset('sky') + '")')
document.head.append(style)
if (classic) import('./arcade/main.js')
else import('./main.js')
