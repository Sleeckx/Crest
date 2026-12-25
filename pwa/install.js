// This block runs in the hosted game only. Register permission events before
// loading the game. The bubbles never block the game from starting.
if (window.isSecureContext && /^https?:$/.test(location.protocol) && window.top === window) {
  const appMode = matchMedia('(display-mode: standalone)');
  const storageKey = 'crest.home-screen.v1';
  const base = new URL('./', location.href).href;
  const read = () => { try { return localStorage.getItem(storageKey) } catch { return '' } };
  const save = value => { try { localStorage.setItem(storageKey, String(value)) } catch {} };
  let deferred, view, offer = true, prompting = false;
  let installed = appMode.matches || read() === 'installed';
  let offline = 'saving';
  if (appMode.matches) save('installed');
  document.querySelector('link[rel=icon]').href = './icon-192.png';

  function setStatus(value) {
    offline = value;
    view?.refresh();
  }
  async function prepare(){
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', {scope:'./',updateViaCache:'none'});
      if (!reg.active && reg.installing) {
        const worker=reg.installing;
        worker.addEventListener('statechange',()=>{
          if(worker.state==='redundant' && !reg.active) setStatus('retry');
        });
      }
      const ready = await navigator.serviceWorker.ready;
      if (ready.scope === base) setStatus('ready');
    } catch { setStatus('retry') }
  }
  window.addEventListener('online',()=>{ if (offline==='retry') prepare() });
  window.addEventListener('load',prepare,{once:true});
  window.addEventListener('beforeinstallprompt', event=>{
    event.preventDefault();
    deferred=event;
    // A new native prompt also means a previously installed copy was removed.
    if (!appMode.matches && installed) {
      installed=false;
      save(0);
    }
    view?.refresh();
  });
  function celebrate() {
    deferred=null;
    const fresh=!installed;
    installed=true;
    save('installed');
    view?.hide();
    view?.refresh();
    if(fresh)view?.celebrate();
  }
  window.addEventListener('appinstalled',celebrate);
  window.addEventListener('storage',e=>{
    if(e.key!==storageKey)return;
    if(e.newValue==='installed'){
      installed=true;
      deferred=null;
      view?.refresh();
    }else if(Number(e.newValue)>Date.now()){
      offer=false;
      view?.hide();
    }
  });
  appMode.addEventListener('change',()=>{ if(appMode.matches)celebrate() });

  async function install(){
    if (installed || prompting) return;
    if (!deferred) {
      view.instructions();
      return;
    }
    const current=deferred;
    prompting=true;
    deferred=null;
    view.hide();
    view.refresh();
    try {
      const result = await current.prompt();
      const choice = result?.outcome ? result : await current.userChoice;
      if(choice.outcome==='accepted')celebrate();
      else save(Date.now()+7*86400000);
    } catch { view.instructions() }
    finally { prompting=false; view.refresh() }
  }

  // Return the self-contained build. Keep the HTML exactly as produced by
  // the single-file build, with no external manifest or worker requests.
  async function download(button,tr) {
    button.disabled=true;
    const status=button.querySelector('small');
    try {
      const res = await fetch('./');
      if(!res.ok)throw Error('fetch');
      const source = await res.text();
      const start = source.indexOf('<!-- crest:host -->');
      const close = '<!-- /crest:host -->';
      const end = source.lastIndexOf(close);
      if (start<0 || end<start || !source.includes('id="world"')) throw Error('invalid copy');
      const file = new Blob([source.slice(0,start),source.slice(end+close.length)],{type:'text/html;charset=utf-8'});
      const a = document.createElement('a');
      a.href=URL.createObjectURL(file);
      a.download='Crest.html';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      status.textContent=tr('One file to play offline');
    } catch {status.textContent=tr('Couldn’t save. Try again online.')}
    finally { button.disabled=false }
  }

  window.crestInstall={connect(ui,tr,icon){
    const game=ui.game;
    const scene=document.getElementById('world');
    const bubble=document.createElement('section');
    bubble.id='takeHome';
    bubble.setAttribute('role','group');
    bubble.setAttribute('aria-labelledby','homeQuestion');
    bubble.hidden=true;
    bubble.innerHTML='<div class="homeAsk"><img width="44" height="44" src="./icon-192.png" alt=""><b id="homeQuestion"></b></div>'+
      '<div class="homeChoice"><button class="homeLater"></button><button class="homeYes"></button></div>'+
      '<small id="homeHow" hidden></small>';
    scene.insertBefore(bubble,document.getElementById('tray'));
    const later=bubble.querySelector('.homeLater'),yes=bubble.querySelector('.homeYes'),how=bubble.querySelector('small');
    const help='Open Chrome’s ⋮ menu, tap Add to Home screen, then Install.';
    let next=Infinity,until=0;
    function hide(){
      if(bubble.hidden)return;
      bubble.hidden=true;
      game.nextEmote=Math.min(game.nextEmote,game.clock+3);
      game.sound.hush();
      if(bubble.contains(document.activeElement))document.getElementById('touch').focus({preventScroll:true});
    }
    function dismiss(){
      offer=false;
      save(Date.now()+7*86400000);
      hide();
    }
    later.addEventListener('click',dismiss);
    yes.addEventListener('click',install);
    window.addEventListener('keydown',event=>{ if(event.key==='Escape'&&!bubble.hidden)dismiss() });
    window.addEventListener('pointerdown',event=>{
      if(!bubble.hidden&&!bubble.contains(event.target))hide();
    },{capture:true,passive:true});

    function refresh(){
      if(installed)hide();
      const holder=document.getElementById('getCrest');
      if(holder){
        const label=holder.querySelector('b');
        label.textContent=tr(installed?'Crest is installed':'Install Crest');
        holder.disabled=installed||prompting;
        holder.querySelector('.arrow').innerHTML=icon(installed?'check':'arrow');
        const status=document.getElementById('offlineStatus');
        status.textContent=tr(offline==='ready'?'Ready offline':offline==='retry'?'Reconnect to save offline':'Saving for offline play…');
        status.dataset.state=offline;
        if(installed||deferred)document.getElementById('installGuide').hidden=true;
      }
      if(!bubble.hidden){
        bubble.querySelector('b').textContent=tr('Can I live on your phone?');
        later.textContent=tr('Later');
        yes.textContent=tr('Install');
        if(deferred){how.hidden=true;yes.hidden=false}
      }
    }

    function settings(){
      const content=ui.content;
      content.insertAdjacentHTML('afterbegin','<button class="line" id="getCrest"><img width="44" height="44" alt="" src="./icon-192.png">'+
        '<span class="label"><b></b><small id="offlineStatus" role="status"></small></span><span class="arrow"></span></button>'+
        '<div id="installGuide" role="status" hidden></div>');
      content.querySelector('.fine').insertAdjacentHTML('beforebegin','<button class="line" id="saveCrest"><span class="glyph">'+icon('download')+
        '</span><span class="label">'+tr('Download HTML')+'<small>'+tr('One file to play offline')+'</small></span></button>');
      content.querySelector('#getCrest').addEventListener('click',install);
      content.querySelector('#saveCrest').addEventListener('click',event=>download(event.currentTarget,tr));
      refresh();
    }
    function instructions(){
      const guide = document.getElementById('installGuide');
      if(guide){
        guide.textContent=tr(help);
        guide.hidden=false;
      } else {
        bubble.hidden=false;
        refresh();
        how.hidden=false;
        how.textContent=tr(help);
        yes.hidden=true;
        until=game.clock+24;
        place();
      }
    }
    function place(){
      const stage=game.stage;
      const left=Math.max(bubble.offsetWidth/2+12,Math.min(stage.w-bubble.offsetWidth/2-12,stage.px(game.shownX)));
      bubble.style.left=left+'px';
      bubble.style.top='max(calc(var(--top) + 10px), '+Math.floor(stage.py(2.72)-bubble.offsetHeight-25)+'px)';
    }
    window.addEventListener('resize',()=>{if(!bubble.hidden)requestAnimationFrame(place)});
    function celebrate(){
      if(game.name==='idle'&&!game.gameActive&&!game.air&&!game.touch&&!ui.open)game.begin('cheer',{auto:true});
      if(!game.gameActive&&!game.asleep&&!game.dancing){
        game.fx.spawn('heart',game.x,1.81,5,.9);
        game.sound.say('love',.31);
      }
    }
    function greet(){
      if(!installed && !(Number(read())>Date.now()))next=game.clock+4.8;
    }
    function step(){
      if(!bubble.hidden){
        if(game.name==='idle')game.nextEmote=Math.max(game.nextEmote,until+.1);
        if(game.clock>=until || ui.showing || ui.open || game.gameActive || game.air>0 ||
          !(game.name==='idle'||(game.name==='hi'&&game.action.home)))hide();
        return;
      }
      if(!offer || installed || game.clock<next || prompting || document.hidden || !navigator.onLine || ui.showing || ui.open || game.touch ||
        game.gameActive || game.name!=='idle' || game.action.pending || game.treats.length || game.air || game.feelings.lonely>.2 ||
        game.action.time<.44 || !ui.tip.hidden || game.stage.h<430 || game.stage.h<game.stage.w)return;
      offer=false;
      save(Date.now()+86400000);
      bubble.hidden=false;
      until=game.clock+13;
      game.nextAsk=Math.max(game.nextAsk,until+4);
      if(!game.calm)game.begin('hi',{auto:true,side:game.x>0?-1:1,home:true});
      game.nextEmote=until+1;
      game.sound.say('home',.33,1.032,.22);
      refresh();
      place();
      ui.announce(tr('Can I live on your phone?'));
    }
    view={hide,settings,refresh,greet,step,instructions,celebrate};
    return view;
  }};
}
