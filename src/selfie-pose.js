import {neutral} from './pose.js';
import {hatOf} from './looks.js';
import {favourite} from './memory.js';
import {bell,cos,mix,ramp,sin} from './math.js';

export const poses=['Wave','Plush hug','Hooray','Big smile'];

// A photo has an authored beat of its own. Never sample a blink, a
// half-raised arm, the pose from the game underneath, or a mid-song mouth.
export function selfiePose(memory,style,side,time,still=false,ready=0,voice=0){
  const p=neutral(),wave=side<0?0:1;
  if(still)time=0;
  // Anticipate the shutter during a countdown, then gently settle back
  // into motion. The picture itself always uses the fully posed beat.
  const move=still?0:(memory.calm?.26:1)*(1-ready*.79);
  const breathe=sin(3.83*time)*move;
  const wiggle=sin(time*10.4)*move*(.67+.33*cos(time*2.15));
  const blink=still?0:bell((time+.37)%4.18,3.55,.069)*(1-ready);
  p.look=memory;p.hat=hatOf(memory);
  p.open=1.094*(1-blink);p.glint=1.32;p.blush=1.04;
  p.width=1-.011*breathe;p.height=1+.016*breathe;
  p.bodyY+=.016*breathe;p.wide=1.064;p.mouth=.799+.047*breathe;
  p.pitch=-.019-.015*breathe;
  p.plumes=[.042*wiggle,.062*sin(time*4.3)*move,-.044*wiggle];
  p.gazeY=.059;p.gazeX=.061*move*sin(time*1.67);
  p.hands=[[-.287,-.326,.93],[.287,-.326,.93]];
  if(style===0){
    p.tilt=side*(.161+.026*breathe);p.turn=-side*.11;
    p.bend=-side*.043;
    p.hands[wave]=[side*(1.17+.112*wiggle),.414-.098*wiggle,.54+.053*wiggle];
    p.paws[wave]=1;p.feet[wave][3]+=side*.12;
  }else if(style===1){
    const hug=.5+.4*breathe;
    p.tilt=side*(.113+.038*hug);p.turn=side*.035;
    p.mouth=.492+.047*breathe;p.blush=1.267;p.cheek=.011;
    p.plush=p.collect=1;p.toy=favourite(memory);p.toySide=-side;p.snug=hug;
  }else if(style===2){
    p.tilt=side*(.044+.061*breathe);
    p.mouth=.976;p.wide=1.095;p.open*=1.028;
    p.hands=[[-1.09,.39+.079*wiggle,.571],[1.09,.39-.079*wiggle,.571]];
    p.paws=[1,1];
    p.height+=.038;p.bodyY+=.038;
    p.feet[1-wave][1]+=.067+.031*breathe;
  }else{
    p.tilt=-side*(.156+.024*breathe);p.turn=side*.077;
    p.arch=1;p.open=0;p.blush=1.293;p.mouth=.91+.047*breathe;
    p.cheek=.023;p.pitch=-.085+.019*breathe;
    p.hands=[[-.554,-.106+.022*wiggle,.866],[.554,-.106-.022*wiggle,.866]];
    p.elbows=[.011,.011];
  }
  if(!still){
    p.tilt+=.031*cos(time*2.7)*move*(1-ready);
    p.mouth=mix(p.mouth,.29+.749*voice,ramp(.07,.38,voice)*(1-ready));
    p.gazeX*=1-ready;
  }
  return p;
}
