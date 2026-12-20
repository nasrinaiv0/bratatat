import picker from './characters/picker.css?inline'
import party from './src/ar/party.css?inline'
import urban from './src/world/urban.css?inline'
import armory from './armory.css?inline'
import settings from './settings.css?inline'
import lobby from './style.css?inline'
import combat from './combat.css?inline'

const style=document.createElement('style')
style.textContent=[party, urban, armory, settings, lobby, combat, picker].join('\n')
document.head.append(style)
