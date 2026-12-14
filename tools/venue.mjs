// Run on the operator's machine. Only the PNGs are for participants.
// Never put a venue configuration under public/ or dist/.
import QRCode from 'qrcode'
import {randomBytes} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import {zones} from '../src/ar/zones.js'

mkdirSync('artifacts',{recursive:true})
const fresh=process.argv.includes('--new')
function number(key){
 const raw=process.env[key]?.trim()
 if(!raw||!Number.isFinite(Number(raw)))throw Error('Set '+key+' for the approved venue')
 return Number(raw)
}
const venues=zones(fresh?[{
 lat:number('VENUE_LAT'),lon:number('VENUE_LON'),radius:number('VENUE_RADIUS'),
 tags:process.argv.includes('--rooms-only')?undefined:Array.from({length:2},()=>'BR1-'+randomBytes(14).toString('base64url'))
}]:JSON.parse(process.env.AR_ZONES||'[]'))
if(!venues.length)throw Error('Set AR_ZONES or use --new')
if(fresh){
 writeFileSync('artifacts/venue.env',"AR_ZONES='"+JSON.stringify(venues)+"'\n",{flag:'wx',mode:0o600})
 console.log('Private configuration saved in artifacts/venue.env')
}
for(const [i,{tags=[]}] of venues.entries())for(const [index,marker] of tags.entries()){
 const path='artifacts/venue-'+i+'-'+(index?'B':'A')+'.png'
 await QRCode.toFile(path,marker,{width:1200,margin:4,errorCorrectionLevel:'M'})
 console.log('Tag ready at '+path)
}
