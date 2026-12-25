// The score is measured from frames delivered to the game, including time
// spent waiting for the GPU. Device hints only choose the starting settings.
const levels=[
  {background:2.3, foreground:2.3, pet:2.56, fibres:30500},
  {background:1.6, foreground:1.8, pet:2,    fibres:12000},
  {background:1.2, foreground:1.4, pet:1.55, fibres:4600},
  {background:1,   foreground:1.1, pet:1.18, fibres:1350}
];

export function modestDevice({deviceMemory,hardwareConcurrency}){
  return deviceMemory<=4||hardwareConcurrency<=4;
}
export class RenderQuality {
  constructor(start=0){
    this.level=start;
    this.fps=0;
    this.recovery=6000;
    this.reset();
  }
  get settings(){return levels[this.level]}
  reset(){
    this.total=this.count=this.late=this.good=0;
  }
  sample(ms){
    // Ignore app resumes, suspended frames and an occasional long stall.
    if(!(ms>0)||ms>750){this.reset();return false}
    this.total+=ms;
    this.count++;
    if(ms>23)this.late++;
    if(this.total<900||this.count<8)return false;

    const fps=this.fps=1000*this.count/this.total;
    const late=this.late/this.count;
    const elapsed=this.total;
    this.count=this.late=this.total=0;
    const previous=this.level;
    if(fps<46&&late>.2){
      // Drop promptly under load. If a probe immediately costs frames,
      // lengthen the next stable interval to avoid oscillating on the edge.
      if(this.probing)this.recovery=Math.min(48000,this.recovery*2);
      this.level=Math.min(levels.length-1,previous+(fps<22?2:1));
      this.probing=false;this.good=0;
    }else if(previous>0&&fps>=55&&late<.06){
      this.good+=elapsed;
      if(this.good>=this.recovery){
        this.level--;this.good=0;this.probing=true;
      }
    }else this.good=0;
    if(this.probing&&this.level===previous&&late<.06){
      this.probing=false;this.recovery=6000;
    }
    return previous!==this.level;
  }
}
