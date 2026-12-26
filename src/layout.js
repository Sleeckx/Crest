import {clamp,max,min} from './math.js';

// All play coordinates are in body radii. One unit has the same length along X and Y.
export class Stage {
  constructor(w=390,h=840,top=86,bottom=121) {this.fit(w,h,top,bottom)}
  fit(w,h,top=86,bottom=121,mode='home') {
    this.w=w;this.h=h;this.top=top;this.bottom=bottom;
    const free=max(112,h-top-bottom);
    this.mode=mode;
    this.table=['cups','echo','pairs','snacks'].includes(mode);
    const playing=mode!=='home';
    if(mode==='bath'){
      this.u=min(w*.291,free*.225,212);
      this.floor=top+.5*free+1.237*this.u;
    }else if(mode==='pairs'){
      this.u=min(w*.211,free*.161,198);
      this.floor=top+.526*free;
    }else if(this.table){
      this.u=min(w*.225,free*.215,h*.198,205);
      this.floor=top+free*.5+.914*this.u;
    }else if(playing){
      this.u=min(w*.17,free*.183,h*.16,194);
      this.floor=top+free-.621*this.u;
    }else{
      this.u=min(w*.271,free*.273,h*.204,258);
      this.floor=top+.5*free+1.303*this.u;
    }
    this.cx=w*.5;
    this.half=this.cx/this.u;
    this.limit=max(0,this.half-1.35);
    this.ceiling=max(2.53,(this.floor-(playing?top+2:12))/this.u);
    this.fly=max(.34,(this.floor-max(16,top*.72))/this.u-2.713);
    this.front=(h-bottom+19-this.floor)/this.u;
    this.spread=min(w*.296/this.u,1.58);
    this.tableY=-min(.71,(h-bottom-this.floor)/this.u-.591);
  }
  point(x,y){return {x:(x-this.cx)/this.u,y:(this.floor-y)/this.u}}
  px(x){return this.cx+x*this.u}
  py(y){return this.floor-y*this.u}
  safe(x,clearance=1.35){
    const limit=max(0,this.half-clearance);
    return clamp(x,-limit,limit);
  }
}
