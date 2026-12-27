// Sample the frames Chrome actually delivered, including time waiting for
// the GPU. Device hints only determine where we start.
export const profiles=[
  {background:2.3, foreground:2.3, pet:2.56, fibres:30500, particles:1,   shadow:'soft',   lights:'full'},
  {background:1.6, foreground:1.8, pet:2,    fibres:12000, particles:.84, shadow:'soft',   lights:'full'},
  {background:1.1, foreground:1.4, pet:1.55, fibres:4200,  particles:.65, shadow:'simple', lights:'light'},
  {background:.9,  foreground:1.1, pet:1.18, fibres:1000,  particles:.46, shadow:'simple', lights:'light'},
  {background:.72, foreground:.93, pet:.96,  fibres:0,     particles:.32, shadow:'simple', lights:'low'},
  {background:.64, foreground:.8,  pet:.78,  fibres:0,     particles:.26, shadow:'simple', lights:'low', singleLayer:true},
  {background:.56, foreground:.75, pet:.66,  fibres:0,     particles:.21, shadow:'simple', lights:'low', singleLayer:true}
];
export function modestDevice({deviceMemory,hardwareConcurrency}){
  return deviceMemory<=4||hardwareConcurrency<=4;
}
export function skyScale(dpr,settings){
  return Math.min(dpr,1.5,Math.max(.65,settings.background));
}
export class RenderQuality {
  constructor(start=0){
    this.level=start;
    this.fps=0;
    this.recovery=6000;
    this.probing=false;
    this.reset();
  }
  get settings(){return profiles[this.level]}
  reset(){
    this.total=this.count=this.late=this.overBudget=this.good=0;
  }
  sample(ms){
    // Avoid decisions based on a single stall, resume or context restore.
    if(!(ms>0)||ms>750){this.reset();return false}
    this.total+=ms;this.count++;
    if(ms>23)this.late++;
    // A regular 30 Hz display reports 33.3 or 33.4 ms. Allow for jitter.
    if(ms>35)this.overBudget++;
    const emergency=this.total>=285&&this.count>=5&&this.overBudget>=this.count*.45;
    if(!emergency&&(this.total<860||this.count<8))return false;
    const fps=this.fps=1000*this.count/this.total;
    const late=this.late/this.count;
    const missed=this.overBudget/this.count;
    const elapsed=this.total;
    this.count=this.late=this.overBudget=this.total=0;
    const previous=this.level;
    const struggling=fps<29.8&&missed>.09;
    const headroom=fps<46&&late>.2&&previous<2;
    if(struggling||headroom){
      if(this.probing)this.recovery=Math.min(48000,this.recovery*2);
      this.level=Math.min(profiles.length-1,previous+(struggling&&fps<23?2:1));
      this.probing=false;this.good=0;
    }else if(previous>0&&fps>=(previous>3?42:55)&&late<(previous>3?.46:.06)){
      // Wait several healthy windows before restoring detail. Recover the
      // sharper face first, then return to the full effects more cautiously.
      this.good+=elapsed;
      if(this.good>=(previous>3?this.recovery*.5:this.recovery)){
        this.level--;this.good=0;this.probing=true;
      }
    }else this.good=0;
    if(this.probing&&this.level===previous&&late<.06){
      this.probing=false;this.recovery=6000;
    }
    return previous!==this.level;
  }
}
