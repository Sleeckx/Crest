// A new worker only gets control after the entire release passes its
// integrity checks. An updatefound event alone is never permission to reload.
export function idleForUpdate(ui) {
  const g=ui.game, pair=ui.together;
  return !ui.open&&!ui.showing&&ui.tip.hidden&&!pair?.link&&!pair?.live&&!pair?.match&&
    g.name==='idle'&&g.action.time>=.18&&!g.action.pending&&!g.gameActive&&
    !g.onCall&&!g.hangup&&!g.performing&&!g.asleep&&!g.touch&&!g.response&&
    !g.tingle&&!g.air&&!g.treats.length&&g.driver==null&&g.pawTime<0&&
    !g.peek?.held&&!g.peek?.waiting.size;
}

export class Releases {
  constructor({workers,base,revision,status,refresh,reload,online}) {
    Object.assign(this,{workers,base,revision,status,refresh,reload,online});
    this.pending='';
    this.reloading=false;
    this.retryAt=0;
    this.watched=new WeakSet();
    this.launch=new Promise(resolve=>{this.startGame=resolve});
    if(!workers){
      this.status('retry');this.start();
      return;
    }
    workers.addEventListener('controllerchange',()=>this.identify());
    workers.addEventListener('message',e=>this.receive(e));
    workers.startMessages?.();
    // Fresh install can start straight from the network. A cached launch
    // waits for the check. A broken connection must not trap a player.
    if(workers.controller&&online())this.deadline(3000);
    else this.start();
    this.check();
  }
  deadline(ms){
    if(!this.startGame)return;
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>this.start(),ms);
  }
  start(){
    if(!this.startGame||this.reloading)return;
    clearTimeout(this.timer);
    this.startGame();
    this.startGame=null;
  }
  identify(){
    try{this.workers.controller?.postMessage({type:'crest:check'})}catch{}
  }
  receive({source,data}){
    if(!source||source!==this.workers.controller||data?.type!=='crest:release'||
      typeof data.revision!=='string'||!data.revision||this.reloading)return;
    const next=data.revision;
    if(next===this.revision){
      if(this.pending){this.pending='';this.refresh()}
      if(!this.checking&&!this.candidate)this.start();
      return;
    }
    if(this.pending===next)return;
    this.pending=next;
    // Nothing to save until the game has started. A running window
    // instead waits for its next safe idle frame, even on reconnect.
    if(this.startGame)this.apply();
    else this.refresh();
  }
  apply(){
    if(this.reloading||!this.pending)return;
    this.reloading=true;
    clearTimeout(this.timer);
    this.reload();
  }
  step(ui,now){
    if(this.reloading||!this.pending||now<this.retryAt||!idleForUpdate(ui))return;
    ui.updateMemory();
    if(ui.saved===false){
      // Don't lose unsaved progress or hammer storage on a full phone.
      this.retryAt=now+5000;
      return;
    }
    this.apply();
  }
  watch(worker,reg){
    if(!worker||this.watched.has(worker))return;
    this.watched.add(worker);
    this.candidate=worker;
    this.deadline(45000);
    const changed=()=>{
      if(worker.state!=='activated'&&worker.state!=='redundant')return;
      worker.removeEventListener('statechange',changed);
      if(this.candidate!==worker)return;
      this.candidate=null;
      if(worker.state==='redundant'){
        if(!reg.active)this.status('retry');
        if(!this.checking)this.start();
        return;
      }
      this.status('ready');
      this.deadline(2000);
      this.identify();
    };
    worker.addEventListener('statechange',changed);
    changed();
  }
  async check(){
    const workers=this.workers;
    if(!workers||this.checking||this.reloading)return;
    this.checking=true;
    try{
      let reg=await workers.getRegistration(this.base);
      const existing=reg?.scope===this.base&&reg.active;
      if(!existing){
        reg=await workers.register('./sw.js',{scope:'./',updateViaCache:'none'});
      }
      if(reg!==this.reg){
        this.reg=reg;
        reg.addEventListener('updatefound',()=>this.watch(reg.installing,reg));
      }
      if(reg.active)this.status('ready');
      if(existing&&this.online()&&!reg.installing&&!reg.waiting)await reg.update();
      // Chrome may already be updating the registration for this navigation.
      const candidate=reg.installing||reg.waiting||
        (reg.active?.state==='activating'?reg.active:null);
      if(candidate)this.watch(candidate,reg);
    }catch{
      if(!this.reg?.active)this.status('retry');
      if(!this.candidate)this.start();
    }finally{
      this.checking=false;
      if(!this.candidate){
        if(workers.controller)this.identify();
        else this.start();
      }
    }
  }
}
