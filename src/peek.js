import {abs,hypot} from './math.js';

// A quick sky tap still throws a treat. Wait only for touches that could
// become a cover or a sweep starting just to the side of Crest's face.
export class PeekGesture {
  constructor(game){
    this.g=game;this.waiting=new Map();this.hover=false;
  }
  get available(){
    const g=this.g;
    return !g.events.panel?.()&&!g.asleep&&!g.performing&&!g.treats.length&&
      (!g.gameActive||g.mode==='pairs')&&g.name!=='lift'&&g.name!=='fetch'&&
      g.name!=='invite'&&g.name!=='peekaboo'&&!g.air;
  }
  get held(){
    if(this.hover)return true;
    for(const d of this.waiting.values())if(d.cover)return true;
    return false;
  }
  down(x,y,id,hit,size){
    const g=this.g;
    if(hit||g.mode!=='home'||g.touch||g.responding)return false;
    const top=g.stage.py(y)<g.stage.h*.216;
    const side=abs(x-g.shownX)<1.54&&abs(y-g.pose.bodyY-.2)<.43;
    const above=abs(x-g.shownX)<.78&&y>g.pose.bodyY+.636&&y<g.pose.bodyY+1.68;
    if(!top&&!side&&!above)return false;
    if(!this.available&&!(top&&g.action.covered&&this.held))return false;
    const d={x,y,id,top,time:g.clock,cover:false};
    this.waiting.set(id,d);
    if(top&&(this.held||size>=34||Array.from(this.waiting.values()).filter(v=>v.top).length>1))this.cover();
    return true;
  }
  cover(){
    if(this.available&&!this.g.touch&&!this.g.responding)this.start(true);
    for(const d of this.waiting.values())if(d.top)d.cover=true;
  }
  sensor(near){
    if(near===this.hover)return;
    const g=this.g;
    this.hover=near;
    if(near&&this.available&&!g.touch&&!g.responding&&g.mode==='home')this.start(true);
  }
  start(covered,side=1){
    const g=this.g;
    g.attend();
    g.begin('peekaboo',{covered,side,hiddenFor:0});
    if(!g.memory.tricks.includes('peekaboo'))g.award(2,m=>m.tricks.push('peekaboo'));
    g.buzz(0);
  }
  sweep(d,x,y){
    const g=this.g,t=g.clock-d.time;
    if(!this.available||t>.71||d.pad||d.turns||d.petOnly||d.ticklish||g.driver!==null)return false;
    const centre=g.shownX,eye=g.pathY+g.pose.air+(g.pose.bodyY+.172)*g.petScale;
    const start=(d.x-centre)/g.petScale,end=(x-centre)/g.petScale;
    const across=d.y>eye-.225&&y>eye-.261&&abs(start-end)>.979&&start*end<0&&Math.min(abs(start),abs(end))>.283&&
      d.y<eye+.478&&y<eye+.512&&abs(y-d.y)<.488;
    const down=d.y>eye+.485&&y<eye-.285&&abs(start)<.783&&abs(end)<.78&&abs(end-start)<.656;
    if(!across&&!down)return false;
    this.waiting.delete(d.id);
    g.up(x,y,true,d.id);
    this.start(false,end<0?-1:1);
    return true;
  }
  move(x,y,id){
    const d=this.waiting.get(id);
    if(!d)return false;
    if(!d.cover&&!this.sweep(d,x,y)){
      if(hypot(x-d.x,y-d.y)>.269)d.moved=true;
    }
    return true;
  }
  up(id,cancel){
    const d=this.waiting.get(id);
    if(!d)return false;
    this.waiting.delete(id);
    const g=this.g;
    if(!d.cover&&!cancel&&!g.responding&&!g.touch&&!g.gameActive&&!g.performing&&!g.asleep&&
        !g.events.panel?.()&&g.name!=='peekaboo')g.drop(d.x,d.y);
    return true;
  }
  hold(){
    for(const d of this.waiting.values()){
      if(d.top&&!d.cover&&!d.moved&&this.g.clock-d.time>=.32){this.cover();break}
    }
  }
  step(dt){
    const a=this.g.action;
    if(a.name!=='peekaboo'||!a.covered)return;
    if(this.held&&a.hiddenFor<9){
      if(a.time>1.7){
        a.time=1.7;a.hiddenFor+=dt;
      }
    }else{
      // Finish the initial hide even for a very short cover, then reveal
      // from the closed pose. Don't jump the arm mid-peek on release.
      if(a.time>.576&&a.time<.857){a.shortCover=true;a.time=1.711}
      if(a.time>=.857&&a.time<1.967)a.time=Math.min(1.967,a.time+dt*1.52);
    }
  }
  reset(){
    this.waiting.clear();this.hover=false;
  }
}

// On devices exposing a hand or light sensor, ignore slow changes in
// room lighting. Require a clear, rapid cover and a separate release.
export class CoverSensor {
  constructor(change){this.change=change;this.reset()}
  reset(){
    this.base=null;this.near=false;this.since=null;this.active=false;
  }
  proximity(value,time){
    if(value===this.near)return;
    this.near=value;this.since=value?time:null;
    if(!value&&this.active){this.active=false;this.change(false)}
  }
  light(value,time){
    if(!Number.isFinite(value)||value<0)return;
    if(this.base===null)this.base=value;
    if(this.near){
      if(value>this.base*.41){this.proximity(false,time);this.base=value}
    }else if(this.base>32&&value<this.base*.14)this.proximity(true,time);
    else this.base=value;
  }
  frame(time){
    if(this.near&&!this.active&&time-this.since>=135){this.active=true;this.change(true)}
  }
}
