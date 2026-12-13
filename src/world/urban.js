import grove from './bgc.json' with {type:'json'}
import palma from './davao.json' with {type:'json'}
import { volumeGrid } from '../physics/urban.js'

function district(id,area,urban,light){
 const roads=[],blocks=[]
 const {span,widths}=urban
 for(const centre of [-span,0,span]){
  roads.push([centre?7.5:widths[0],[centre,-93,centre,93]],[centre?7.5:widths[1],[-93,centre,93,centre]])
 }
 for(const [x,z,w,d,low,h] of urban.walls)if(w>4&&d>4)
   blocks.push([h,[x-w/2,z-d/2,x+w/2,z-d/2,x+w/2,z+d/2,x-w/2,z+d/2]])
 return {id,city:urban.id,area,light,label:urban.id==='bgc'?'BGC':'Davao City',
    x:0,z:0,yaw:0,limit:span+21,roads,blocks,parks:[],water:[],grid:volumeGrid(urban),urban}
}
export const expanded={palma:district('palma','Palma Market',palma,'sunset'),prism:district('prism','Ninth Grove',grove,'night')}
