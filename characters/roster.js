import { group, materials } from './parts.js'
import { helmet } from './helmet.js'
import { torso } from './torso.js'
import { legs } from './legs.js'
import { arms } from './arms.js'
import { cloak } from './cloaks.js'
import { leader } from './leaders.js'
import { specialist } from './specialists.js'
import { mechBody } from './mech-body.js'
import { mechArms } from './mech-arms.js'
import { mechLegs } from './mech-legs.js'
import { titan } from './titans.js'
import { android } from './androids.js'
import { drone } from './drones.js'

// Operators share a pose and attachment points, with individual suits,
// silhouettes, visors and equipment.
const suits = {
  Volt: {},
  Ghost: { red: 'violet', wine: 'armor', cyan: 'purple', steel: 'violet' },
  Nova: { red: 'green', wine: 'green', armor: 'white', cyan: 'mint', steel: 'silver' },
  Bulwark: { red: 'amber', wine: 'steel', cyan: 'orange', armor: 'steel' },
  Glitch: { red: 'teal', wine: 'armor', cyan: 'aqua', steel: 'teal' },
  Echo: { red: 'blue', wine: 'cobalt', cyan: 'azure', armor: 'cobalt', steel: 'white' },
  Pyra: { cyan: 'orange', steel: 'amber' },
  Frost: { red: 'ice', wine: 'blue', cyan: 'azure', armor: 'white', steel: 'blue', suit: 'cobalt' },
  Rift: { red: 'pink', wine: 'violet', cyan: 'magenta', steel: 'pink' },
  Sol: { red: 'gold', wine: 'blue', armor: 'cobalt', steel: 'gold', cyan: 'azure' },
}
export const mechs = ['Titan Guardian', 'Mini Titan', 'Colossus']
export const groups = {
  Operators: Object.keys(suits),
  'Robots & mechs': ['Robotic Soldier', 'Elite Android', ...mechs],
  Drones: ['Recon Drone', 'Assault Drone', 'Shield Drone', 'Medic Drone', 'Heavy Drone'],
}
export const roster = Object.values(groups).flat()

export function poseFor(name, face) {
  if (groups.Drones.includes(name)) return drone(name)
  if (name === 'Robotic Soldier' || name === 'Elite Android') return android(name)
  const root = group()
  if (!suits[name]) {
    root.add(mechBody(), mechLegs())
    if (name !== 'Mini Titan') root.add(mechArms())
    return titan(name, root)
  }
  const body = group(root)
  body.add(torso(), arms(), legs())
  if (['Nova', 'Glitch', 'Pyra', 'Frost', 'Rift'].includes(name))
    body.scale.set(0.84, 1, 0.9)
  if (name === 'Bulwark') body.scale.set(1.23, 1, 1.13)
  const palette = new Map(Object.entries(suits[name]).map(([from, to]) =>
    [materials[from], materials[to]],
  ))
  body.traverse((part) => {
    if (palette.has(part.material)) part.material = palette.get(part.material)
  })
  if (name === 'Volt') root.add(helmet(face))
  else if (['Ghost', 'Rift', 'Frost'].includes(name)) cloak(name, root, face)
  else if (['Pyra', 'Glitch', 'Sol'].includes(name)) leader(name, root, face)
  else specialist(name, root, face)
  return root
}

export function tintProp(name, gun) {
  if (gun.id === 0) {
    const palette = suits[name] || {}
    materials.paint.color.copy(materials[palette.red || 'red'].color)
    materials.glow.emissive.copy(materials[palette.cyan || 'cyan'].emissive)
  } else {
    materials.paint.color.setStyle(`hsl(${gun.h}, 82%, 58%)`)
    materials.glow.emissive.setStyle(`hsl(${gun.skin ? gun.accent : gun.h}, 100%, 63%)`)
  }
}
