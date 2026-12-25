// Inspect the UI supplied to the real hosted invitation code in a test
// browser only. Advance foreground time without waiting minutes in CI.
export async function watchOffers(page){
  await page.addInitScript(()=>{
    Object.defineProperty(window,'crestInstall',{configurable:true,set(service){
      const connect=service.connect;
      service.connect=function(ui,...args){
        window.offerUI=ui;
        return connect.call(this,ui,...args);
      };
      Object.defineProperty(window,'crestInstall',{value:service,configurable:true});
    }});
  });
}
export async function advanceOffer(page,seconds){
  return page.evaluate(seconds=>{
    const ui=window.offerUI,g=ui.game;
    g.clock+=seconds;g.nextEmote=g.nextAsk=g.clock+80;
    g.inviting=g.showPaw=false;g.pawTime=-1;
    g.begin('idle');g.action.time=.74;
    ui.prompt();
    return {
      showing:ui.install.speaking(),label:document.querySelector('#homeQuestion').textContent,
      gesture:g.action.home,update:g.action.update,spoken:g.sound.wantedVoice
    };
  },seconds);
}
