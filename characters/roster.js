import { group, materials } from './parts.js'
import { operator } from './operators.js'
import { cloak } from './cloaks.js'
import { leader } from './leaders.js'
import { specialist } from './specialists.js'
import { mechBody } from './mech-body.js'
import { mechArms } from './mech-arms.js'
import { mechLegs } from './mech-legs.js'
import { titan } from './titans.js'
import { android } from './androids.js'
import { drone } from './drones.js'

const colors = {
  Bratatat: ['red', 'orange'],
  Volt: ['red', 'cyan'],
  Ghost: ['violet', 'purple'],
  Nova: ['green', 'mint'],
  Bulwark: ['amber', 'orange'],
  Glitch: ['teal', 'aqua'],
  Echo: ['blue', 'azure'],
  Pyra: ['red', 'orange'],
  Frost: ['ice', 'azure'],
  Rift: ['pink', 'magenta'],
  Sol: ['gold', 'azure'],
}

export const mechs = ['Titan Guardian', 'Mini Titan', 'Colossus']
export const groups = {
  Operators: Object.keys(colors).slice(1),
  'Robots & mechs': ['Robotic Soldier', 'Elite Android', ...mechs],
  Drones: ['Recon Drone', 'Assault Drone', 'Shield Drone', 'Medic Drone', 'Heavy Drone'],
}
export const roster = ['Bratatat', ...Object.values(groups).flat()]

export function poseFor(name, texture) {
  if (groups.Drones.includes(name)) return drone(name)
  if (name === 'Robotic Soldier' || name === 'Elite Android') return android(name)
  if (mechs.includes(name)) {
    const root = group()
    root.add(mechBody(), mechLegs())
    if (name !== 'Mini Titan') root.add(mechArms())
    return titan(name, root)
  }
  const root = operator(name, texture)
  if (['Ghost', 'Rift', 'Frost'].includes(name)) cloak(name, root)
  if (['Pyra', 'Glitch', 'Sol'].includes(name)) leader(name, root)
  if (['Echo', 'Bulwark'].includes(name)) specialist(name, root)
  return root
}

export function tintProp(name, gun) {
  if (gun.id === 0) {
    const [paint, glow] = colors[name] || colors.Volt
    materials.paint.color.copy(materials[paint].color)
    materials.glow.emissive.copy(materials[glow].emissive)
  } else {
    materials.paint.color.setStyle(`hsl(${gun.h}, 82%, 58%)`)
    materials.glow.emissive.setStyle(`hsl(${gun.skin ? gun.accent : gun.h}, 100%, 63%)`)
  }
}
