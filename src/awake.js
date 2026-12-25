// Android can revoke a sentinel at any time, including on a low battery.
// Don't repeatedly prompt on a refusal. A visible return or a real tap may retry.
export class ScreenAwake {
  constructor(memory,changed,api=navigator.wakeLock,visible=()=>document.visibilityState==='visible'){
    this.memory=memory;this.changed=changed;this.api=api;
    this.visible=visible;this.status=api?'off':'unsupported';
    this.lock=null;this.ticket=0;this.waiting=false;
  }
  report(state){
    if(this.status===state)return;
    this.status=state;this.changed(state);
  }
  release(){
    this.ticket++;this.waiting=false;
    const lock=this.lock;this.lock=null;
    this.report(!this.api?'unsupported':this.memory.awake?'paused':'off');
    if(lock)lock.release().catch(()=>{});
  }
  async request(){
    if(!this.api)return;
    if(!this.memory.awake||!this.visible()){this.release();return}
    if(this.waiting||this.lock&&!this.lock.released)return;
    const ticket=++this.ticket;
    this.waiting=true;this.report('asking');
    try{
      const lock=await this.api.request('screen');
      if(ticket!==this.ticket||!this.memory.awake||!this.visible()){
        await lock.release();return;
      }
      this.lock=lock;
      lock.addEventListener('release',()=>{
        if(this.lock!==lock)return;
        this.lock=null;this.report('paused');
      },{once:true});
      if(lock.released){this.lock=null;this.report('paused')}
      else this.report('active');
    }catch{if(this.ticket===ticket)this.report('denied')}
    finally{if(this.ticket===ticket)this.waiting=false}
  }
}
