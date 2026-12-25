export const { PI, sin, cos, abs, min, max, sqrt, pow, exp, hypot } = Math;
export const TAU = 2*PI;
export const clamp = (x, a=0, b=1) => max(a,min(b,x));
export const mix = (a,b,t) => a+(b-a)*t;
export const ease = t => t*t*(3-2*t);
export const ramp = (a,b,x) => ease(clamp((x-a)/(b-a)));
export const rise = (x,start,attack,end,release) => ramp(start,attack,x)*(1-ramp(end,release,x));
export const bell = (x,m,s) => Math.exp(-(((x-m)/s)**2));
export const damp = (v,to,speed,dt) => mix(v,to,1-exp(-speed*dt));
export const rand = (a,b) => a+(b-a)*Math.random();
export const pick = arr => arr[Math.floor(Math.random()*arr.length)];
export const seeded = seed => () => {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
export const wrapAngle = a => ((a+540)%360+360)%360-180;

// A semi-implicit damped spring with substeps keeps follow-through stable on slow phones.
export class Spring {
  constructor(x=0) { this.x=x;this.v=0; }
  set(x=0) {this.x=x;this.v=0}
  step(target,dt,freq=16,loss=.67) {
    for(let n=Math.ceil(dt*120),h=dt/n;n>0;n--) {
      this.v+=(freq*freq*(target-this.x)-2*loss*freq*this.v)*h;
      this.x+=this.v*h;
    }
    return this.x;
  }
}
