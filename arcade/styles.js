import picker from '../characters/picker.css?inline'
import arcade from './style.css?inline'
import tide from '../tide/game.css?inline'
import movement from './movement.css?inline'

const style=document.createElement('style')
style.textContent=[arcade, tide, movement, picker].join('\n')
document.head.append(style)
