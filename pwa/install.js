import {Invitations} from './invitations.js';

// This block runs in the hosted game only. Register permission events before
// loading the game. The bubbles never block the game from starting.
if (window.isSecureContext && /^https?:$/.test(location.protocol) && window.top === window) {
  const appMode = matchMedia('(display-mode: standalone)');
  const storageKey = 'crest.home-screen.v1';
  const base = new URL('./', location.href).href;
  const read = () => { try { return localStorage.getItem(storageKey) } catch { return '' } };
  const save = value => { try { localStorage.setItem(storageKey, String(value)) } catch {} };
  let deferred, view, prompting = false;
  const invitations=new Invitations();
  let installed = appMode.matches || read() === 'installed';
  let offline = 'saving';
  if (appMode.matches) {
    save('installed');
    // Older Android installs may keep the previous portrait-only WebAPK
    // until Chrome refreshes its manifest. Allow this window to turn now.
    screen.orientation.lock?.('any').catch(()=>{});
  }
  document.querySelector('link[rel=icon]').href = './icon-192.png';

  function setStatus(value) {
    offline = value;
    view?.refresh();
  }
  const workers=navigator.serviceWorker;
  // Use embedded images in the manifest. Android can request launcher icons
  // outside our worker, where a private URL would not resolve.
  const iconStore='crest-portrait:'+base,iconURL=new URL('user-icon.json',base).href;
  const manifestLink=document.querySelector('link[rel=manifest]');
  const standard='./icon-192.png';
  let iconSrc=standard,queue=Promise.resolve(),pendingManifest=false;
  function refreshManifest(){
    if(!workers?.controller){pendingManifest=true;return}
    pendingManifest=false;
    // A changed URL tells Chrome to re-read the manifest. Keep its explicit
    // app id and scope stable across every wardrobe and release change.
    manifestLink.href='./manifest.webmanifest'+(iconSrc===standard?'':'?portrait='+Date.now().toString(36));
  }
  workers?.addEventListener('controllerchange',()=>{if(pendingManifest)refreshManifest()});
  function displayPortrait(source){
    iconSrc=source||standard;
    document.querySelector('link[rel=icon]').href=iconSrc;
    for(const img of document.querySelectorAll('#getCrest img,#takeHome[data-kind=install] img'))img.src=iconSrc;
  }
  function portrait(photo,key,small,iconCanvas,season){
    const wasCustom=iconSrc!==standard;
    displayPortrait(small);
    queue=queue.then(async()=>{
      if(!photo){
        if(await caches.delete(iconStore)||wasCustom)refreshManifest();
        return;
      }
      const previous=await caches.match(iconURL,{cacheName:iconStore});
      if(previous&&(await previous.json()).key===key){
        // Another window may have refreshed the cache while we were
        // choosing colours. This document must also pick up its manifest.
        refreshManifest();
        return;
      }
      const large=iconCanvas(photo,512).toDataURL('image/jpeg',.965);
      const mask=iconCanvas(photo,512,true).toDataURL('image/jpeg',.965);
      const cache=await caches.open(iconStore);
      await cache.put(iconURL,new Response(JSON.stringify({key,small,large,mask,season})));
      refreshManifest();
    }).catch(()=>{}); // Saving a local icon must never interrupt the game.
  }
  async function restorePortrait(key){
    try{
      const cached=await caches.match(iconURL,{cacheName:iconStore});
      if(!cached)return false;
      const saved=await cached.json();
      if(saved.key!==key||!saved.small?.startsWith('data:image/png;base64,'))return false;
      if(view?.ui.outfit.key!==key)return false;
      displayPortrait(saved.small);
      return true;
    }catch{return false}
  }
  const revision=document.querySelector('meta[name=crest-release]').content;
  let update='',checking=false,hiddenAt=0,candidate=null;
  // A returning player can start playing from cache immediately. Keep the
  // opening thought bubble free until Chrome finishes the release check.
  function watchDownload(worker){
    if(!worker||candidate===worker)return;
    candidate=worker;
    function inspect(){
      if(candidate!==worker||worker.state==='redundant'||worker.state==='activated'){
        worker.removeEventListener('statechange',inspect);
        if(candidate!==worker)return;
        if(worker.state==='redundant')candidate=null;
        else checkRelease(); // hold until the new controller reports its version
      }
    }
    worker.addEventListener('statechange',inspect);
    inspect();
  }
  function checkRelease(){
    workers.controller?.postMessage({type:'crest:check'});
  }
  workers?.addEventListener('controllerchange',checkRelease);
  workers?.addEventListener('message',event=>{
    if(event.source!==workers.controller||event.data?.type!=='crest:release')return;
    const next=event.data.revision;
    if(!next)return;
    if(candidate===event.source)candidate=null;
    const available=next===revision?'':next;
    if(update===available)return;
    update=available;
    invitations.release(update);
    view?.refresh();
  });
  async function prepare(){
    if(checking)return;
    checking=true;
    try {
      const previous=await workers.getRegistration(base);
      if(previous?.scope===base&&previous.active){
        setStatus('ready');
        checkRelease();
        // The game starts from the local cache while Chrome checks sw.js.
        // An offline launch still has the last verified game.
        if(navigator.onLine){
          if(!previous.installing&&!previous.waiting)await previous.update();
          watchDownload(previous.installing||previous.waiting);
          checkRelease();
        }
        return;
      }
      const reg=await workers.register('./sw.js',{scope:'./',updateViaCache:'none'});
      if(!reg.active&&reg.installing){
        const worker=reg.installing;
        worker.addEventListener('statechange',()=>{
          if(worker.state==='redundant'&&!reg.active)setStatus('retry');
        });
      }
      const ready=await workers.ready;
      if(ready.scope===base)setStatus('ready');
    }catch{
      if(offline!=='ready')setStatus('retry');
    }finally{checking=false}
  }
  window.addEventListener('online',()=>{view?.refresh();prepare()});
  window.addEventListener('offline',()=>view?.refresh());
  // Start the check in the head, before parsing the embedded game and sounds.
  prepare();
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){hiddenAt=Date.now();return}
    if(hiddenAt&&Date.now()-hiddenAt>15000){
      // Android can reuse the previous window when the home icon is tapped.
      prepare();
    }
    hiddenAt=0;
  });
  setInterval(()=>{if(!document.hidden&&!update&&navigator.onLine)prepare()},3*60*1000);
  window.addEventListener('beforeinstallprompt', event=>{
    event.preventDefault();
    deferred=event;
    // A new native prompt also means a previously installed copy was removed.
    if (!appMode.matches && installed) {
      installed=false;
      save(0);
      view?.greet();
    }
    view?.refresh();
  });
  function celebrate() {
    deferred=null;
    const fresh=!installed;
    installed=true;
    save('installed');
    view?.refresh();
    if(fresh&&!update)view?.celebrate();
  }
  window.addEventListener('appinstalled',celebrate);
  window.addEventListener('storage',e=>{
    if(e.key!==storageKey)return;
    if(e.newValue==='installed'){
      installed=true;
      deferred=null;
      view?.refresh();
    }else if(!installed&&Number(e.newValue)>Date.now()){
      view?.postponeInstall(false);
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
    view.postponeInstall();
    view.refresh();
    try {
      const result = await current.prompt();
      const choice = result?.outcome ? result : await current.userChoice;
      if(choice.outcome==='accepted')celebrate();
      else view.postponeInstall();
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
    const updateQuestion='I found an update! Try it with me?';
    const isUpdate=()=>bubble.dataset.kind==='update';
    const paw=document.getElementById('fab');
    const quick=document.createElement('button');
    quick.id='homeQuick';
    quick.hidden=true;
    document.getElementById('dockWrap').append(quick);
    quick.addEventListener('click',()=>update?reload():install());
    let until=0,encoreAt=0,question='';
    const canInstall=()=>!installed&&navigator.onLine;
    const checkingLaunch=()=>!update&&!!workers?.controller&&navigator.onLine&&
      (checking||!!candidate)&&game.clock<30;
    const reserved=()=>!bubble.hidden||checkingLaunch();
    function postponeInstall(notify=true){
      // Later follows the player across a page refresh, not for a whole week.
      if(!isUpdate()&&!bubble.hidden)hide(true);
      else invitations.postpone('install',game.clock,true);
      if(!installed&&notify)save(Date.now()+90000);
    }
    function reload(){
      if(!update)return;
      ui.updateMemory();
      location.reload();
    }
    function hide(later=false){
      if(bubble.hidden)return;
      if(!isUpdate()||update===bubble.dataset.release)invitations.postpone(bubble.dataset.kind,game.clock,later);
      bubble.hidden=true;
      game.nextEmote=Math.min(game.nextEmote,game.clock+3);
      game.sound.hush();
      if(bubble.contains(document.activeElement))document.getElementById('touch').focus({preventScroll:true});
    }
    function dismiss(){
      if(isUpdate())hide(true);
      else postponeInstall();
    }
    later.addEventListener('click',dismiss);
    yes.addEventListener('click',()=>isUpdate()?reload():install());
    window.addEventListener('keydown',event=>{ if(event.key==='Escape'&&!bubble.hidden){event.preventDefault();dismiss()} });
    window.addEventListener('pointerdown',event=>{
      if(!bubble.hidden&&!bubble.contains(event.target))hide();
    },{capture:true,passive:true});

    function refresh(){
      const showInstall=!update&&canInstall();
      const available=!!update||showInstall;
      const action=tr(update?'Reload':'Install');
      document.body.classList.toggle('updateWaiting',!!update);
      document.body.classList.toggle('homeAvailable',available);
      quick.hidden=!available;
      quick.disabled=prompting;
      if(available){
        quick.innerHTML=icon(update?'reload':'download')+'<span>'+tr(update?'Reload':'Install Crest')+'</span>'+icon('arrow');
        quick.setAttribute('aria-label',update?tr('Update ready')+' · '+action:tr('Install Crest'));
        paw.setAttribute('aria-description',tr(update?'Update ready':'Install Crest'));
      }else paw.removeAttribute('aria-description');
      if(!bubble.hidden&&(isUpdate()?bubble.dataset.release!==update:!showInstall))hide();
      const reloadButton=document.getElementById('reloadCrest');
      if(reloadButton)reloadButton.hidden=!update;
      const holder=document.getElementById('getCrest');
      if(holder){
        holder.querySelector('img').src=iconSrc;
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
        bubble.querySelector('b').textContent=tr(question);
        later.textContent=tr('Later');
        yes.innerHTML=icon(isUpdate()?'reload':'download')+'<span>'+action+'</span>';
        if(deferred||isUpdate()){how.hidden=true;yes.hidden=false}
        else if(!how.hidden)how.textContent=tr(help);
      }
    }

    function settings(){
      const content=ui.content;
      content.insertAdjacentHTML('afterbegin','<button class="line" id="getCrest"><img width="44" height="44" alt="" src="./icon-192.png">'+
        '<span class="label"><b></b><small id="offlineStatus" role="status"></small></span><span class="arrow"></span></button>'+
        '<div id="installGuide" role="status" hidden></div>');
      content.querySelector('.fine').insertAdjacentHTML('beforebegin','<button class="line" id="saveCrest"><span class="glyph">'+icon('download')+
        '</span><span class="label">'+tr('Download HTML')+'<small>'+tr('One file to play offline')+'</small></span></button>');
      content.insertAdjacentHTML('afterbegin','<button class="line" id="reloadCrest" hidden><span class="glyph">'+icon('reload')+
        '</span><span class="label"><b>'+tr('Update ready')+'</b><small>'+tr('Reload to play the new version')+'</small></span><span class="arrow">'+icon('arrow')+'</span></button>');
      content.querySelector('#reloadCrest').addEventListener('click',reload);
      content.querySelector('#getCrest').addEventListener('click',install);
      content.querySelector('#saveCrest').addEventListener('click',event=>download(event.currentTarget,tr));
      refresh();
    }
    function instructions(){
      const guide = document.getElementById('installGuide');
      if(guide&&ui.page==='settings'){
        guide.textContent=tr(help);
        guide.hidden=false;
      } else {
        if(update)return;
        if(ui.showing)ui.controls(false);
        if(game.name!=='idle'&&!game.busy&&!game.performing&&!game.asleep)game.begin('idle');
        bubble.dataset.kind='install';
        question='Can I live on your phone?';
        bubble.querySelector('img').src=iconSrc;
        bubble.hidden=false;
        refresh();
        how.hidden=false;
        how.textContent=tr(help);
        yes.hidden=true;
        until=game.clock+36;encoreAt=Infinity;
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
      if(!game.gameActive&&!game.asleep&&!game.performing){
        game.fx.spawn('heart',game.x,1.81,5,.9);
        game.sound.say('love',.31);
      }
    }
    function greet(){
      // Ignore the old one-day and one-week suppression values on upgrade.
      const remaining=(Number(read())-Date.now())/1000;
      invitations.greet(game.clock,remaining>0&&remaining<=90?remaining:0);
    }
    function ask(again){
      const fresh=isUpdate();
      if(!game.calm){
        game.begin('hi',{auto:true,side:game.x>.16?-1:1,home:true,update:fresh});
        game.fx.spawn(fresh?'twinkle':'heart',game.x,1.92,again?3:6,.81);
      }
      game.sound.say(fresh?'update':'home',again?.33:.39,again?1.09:1.027,.18);
    }
    function step(){
      if(ui.together?.live){hide();return}
      if(!bubble.hidden){
        if(game.name==='idle')game.nextEmote=Math.max(game.nextEmote,until+.1);
        if(game.clock>=until || ui.showing || ui.open || game.gameActive || game.air>0 ||
          !(game.name==='idle'||(game.name==='hi'&&game.action.home))){
          hide();return;
        }
        if(game.name==='idle'&&game.clock>=encoreAt&&!document.hidden){
          encoreAt=Infinity;
          ask(true);
        }
        return;
      }
      if(checkingLaunch()){
        if(game.inviting&&game.name==='idle')game.nextEmote=Math.max(game.nextEmote,game.clock+2);
        return;
      }
      const kind=invitations.due(game.clock,!installed);
      const fresh=kind==='update';
      // A verified update gets the opening wave, ahead of the touch hint
      // and the paw lesson. Never displace a player's activity or a menu.
      const greeting=fresh&&game.name==='hi'&&game.action.auto;
      if(!kind||(!fresh&&!navigator.onLine)||prompting||document.hidden||ui.showing||ui.open||game.touch||game.gameActive||
        (game.name!=='idle'&&!greeting)||game.action.pending||game.treats.length||game.air||game.responding||game.feelings.tired||
        (!fresh&&(game.pawTime>=0||game.action.time<.44))||!ui.tip.hidden||
        !document.body.dataset.ready||game.stage.h<430||game.stage.h<game.stage.w)return;
      if(fresh){game.pawTime=-1;game.introTime=0}
      const repeat=invitations.asked(kind)>1;
      question=fresh?(repeat?'My update is ready! Reload with me?':updateQuestion):
        (repeat?'Take me home! Can we play offline?':'Can I live on your phone?');
      bubble.querySelector('img').src=fresh?ui.scene.art.tricks.src:iconSrc;
      how.hidden=true;yes.hidden=false;
      bubble.dataset.kind=kind;
      bubble.dataset.release=update;
      bubble.hidden=false;
      until=game.clock+(fresh?24:18);
      encoreAt=game.clock+7;
      ask(false);
      refresh();
      place();
      ui.announce(tr(question));
    }
    const speaking=()=>!bubble.hidden;
    view={ui,portrait,restorePortrait,settings,refresh,greet,step,instructions,celebrate,speaking,reserved,postponeInstall};
    return view;
  }};
}
