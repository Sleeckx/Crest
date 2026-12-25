import {clamp,mix} from './math.js';
import {projectPoint} from './rig.js';
import {bellyZ,radiusAt} from './feet.js';

// The canvas face and the low-cost shader draw the same two cubic curves.
export function mouthShape(p){
  const howOpen=clamp(p.mouth),sweet=clamp(p.smile),width=clamp(p.wide,.4,1.43);
  const pout=clamp(p.pout,0,1.32)*(1-clamp(howOpen*2.19));
  const crying=clamp(p.sad*1.52)*clamp((howOpen-.056)*5.312);
  const w=width*(65+howOpen*17),d=howOpen*94;
  const curve=sweet*34-pout*60;
  const arc=mix(curve*.8-howOpen*5,-47-d*.22,crying);
  const chin=mix(curve*.8+d*1.3,-24+d*.86,crying);
  const line=howOpen<.16?25-44*howOpen:17;
  return {howOpen,sweet,width,pout,crying,w,d,curve,arc,chin,line};
}

// At the centre of each lip the two control points have a combined
// weight of 3/4. Project the middle of the opening through the live pose.
export function mouthPoint(game){
  const p=game.pose,{pout,crying,arc,chin}=mouthShape(p);
  const row=94+41*(pout+crying)+.375*(arc+chin);
  const y=-.056+.57*(.5-row/272);
  const q=projectPoint(p,0,y,bellyZ*radiusAt(y)+.01);
  return {x:game.shownX+q.x*game.petScale,y:game.pathY+p.air+q.y*game.petScale};
}

export const firstBite=.408,lastBite=.704;
