import {min,max,cos,sin,hypot} from './math.js';

// Share the animated centres with touch input. A narrow or rotated phone
// can change the spacing while an ornament is bobbing.
export function charms(game,stage=game.stage){
  const t=game.calm?0:game.clock,ax=min(.349*stage.w/stage.u,1.322);
  return {
    star:{x:stage.safe(min(-ax+.041*cos(t*1.275),(game.x??0)-1.046),.252),y:1.883+.067*sin(1.68*t)},
    heart:{x:stage.safe(max(ax*.901+.052*sin(t*1.28),(game.x??0)+1.036),.252),y:2.219+.061*cos(1.841*t)}
  };
}

export function charmAt(g,x,y){
  if(g.gameActive||g.air||g.touch||g.responding||g.night>.24||g.pawTime>=0||
    g.treats.length||g.events.panel?.()||g.name!=='idle'&&g.name!=='hi'||g.hit(x,y))return;
  const {star,heart}=charms(g);
  const close=point=>hypot(x-point.x,y-point.y)<=Math.min(.36,Math.max(23/g.stage.u,.233));
  if(close(star))return 'butterfly';
  if(close(heart))return 'present';
}
