import '@fontsource/exo-2/latin-900-italic.css'
import '@fontsource/exo-2/latin-800.css'
import './fonts.css'
import { asset } from './assets.js'

// Both games own the same viewport. Install only the selected game's styles
// and event listeners, including in the single-file, offline distribution.
const mode = new URLSearchParams(location.search).get('mode')
const classic = mode === 'arcade' || mode === 'tidebreak'
document.documentElement.style.setProperty('--game-sky', 'url("' + asset('sky') + '")')
if (classic) import('./arcade/main.js')
else import('./main.js')
