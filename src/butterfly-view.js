import {PI,cos,sin} from './math.js';
import {oval,shadow,sparkle} from './effects.js';
import {butterflyPoint} from './butterfly.js';

// Draw the paired wings at rest once. They hinge separately around the
// thorax, so a change of heading never stretches the body or antennae.
let wing;
function silk(){
  const tile=document.createElement('canvas');
  tile.width=108;tile.height=146;
  const c=tile.getContext('2d');
  c.translate(5,79);c.scale(95,95);
  for(const upper of [false,true]){
    c.beginPath();c.moveTo(.016,.021);
    if(upper){
      c.bezierCurveTo(.072,-.279,.438,-.819,.799,-.702);
      c.bezierCurveTo(1.047,-.629,1.03,-.278,.834,-.091);
      c.bezierCurveTo(.693,.053,.367,.161,.015,.075);
    }else{
      c.bezierCurveTo(.423,-.145,.932,.033,.71,.398);
      c.bezierCurveTo(.562,.687,.25,.593,.128,.357);
      c.quadraticCurveTo(.089,.243,.016,.051);
    }
    c.closePath();
    const ink=c.createLinearGradient(0,upper?-.776:-.054,.16,upper?.162:.596);
    const colors=upper?['#fff2b0','#ffb56e','#fd6b9b','#ae409e']:['#e454a6','#f98fce','#b366ea','#7846bb'];
    colors.forEach((v,i)=>ink.addColorStop(i/3,v));
    c.fillStyle=ink;c.fill();
    c.strokeStyle=upper?'#fff5b9':'#ffe2e9';c.lineWidth=.039;c.stroke();
    if(upper){
      oval(c,.56,-.298,.26,.159,'#fffada99',-.706);
      oval(c,.784,-.543,.097,.083,'#fffbe8');
      oval(c,.851,-.337,.052,.059,'#fff6dd');
      oval(c,.738,-.179,.042,.044,'#fffce2');
      oval(c,.282,-.106,.102,.056,'#ffc4c9',-.72);
    }else{
      oval(c,.418,.257,.142,.102,'#ffd3e3',.741);
      oval(c,.553,.372,.058,.056,'#fffac9');
    }
  }
  return tile;
}
export function paintButterfly(c,g){
  const b=butterflyPoint(g);
  if(!b||b.opacity<.001)return;
  const s=g.stage,x=s.px(b.x),y=s.py(b.y),size=s.u*b.size,t=g.action.time;
  shadow(c,x+.021*s.u,y+.058*s.u,.207*s.u,.105*s.u,.371*b.opacity*b.ground,'#411844');
  c.save();
  c.translate(x,y);c.rotate(b.tilt);c.scale(size/2,size/2);
  c.globalAlpha*=b.opacity;
  wing??=silk();
  for(const side of [-1,1]){
    c.save();
    c.scale(side*(b.spread+side*b.tilt*.185),1-.137*(1-b.spread));
    c.rotate(-.166*(1-b.spread));
    c.drawImage(wing,-5/95,-79/95,108/95,146/95);
    c.restore();
    c.beginPath();c.moveTo(0,-.249);c.quadraticCurveTo(side*.07,-.54,side*.217,-.535);
    c.strokeStyle='#7d3963';c.lineCap='round';c.lineWidth=.034;c.stroke();
    oval(c,side*.217,-.535,.058,.058,'#fff7b2');
  }
  const abdomen=c.createLinearGradient(-.117,0,.129,.034);
  abdomen.addColorStop(0,'#ffb057');abdomen.addColorStop(.33,'#fff7ab');
  abdomen.addColorStop(.722,'#ffc14e');abdomen.addColorStop(1,'#c95759');
  oval(c,0,.106,.113,.291,abdomen);
  oval(c,0,-.159,.155,.145,abdomen);
  for(const k of [-1,1]){
    oval(c,.067*k,-.152,.031,.047,'#482149');
    oval(c,.067*k-.012,-.174,.011,.014,'white');
  }
  c.restore();
  if(!g.calm&&g.action.time<g.action.sneeze-.3){
    for(let i=0;i<3;i++){
      const d=(t*1.35+i/3)%1;
      sparkle(c,x+size*(i%2?.593:-.595)*(.88+.25*cos(i+t*2.1)),y+size*(.15-.692*d),
        size*.082,'#fffbd9',.816*b.opacity*sin(PI*d));
    }
  }
}
