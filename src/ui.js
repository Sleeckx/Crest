import {solveRig,projectPoint} from './rig.js';
import {Outfit} from './outfit.js';
import {phrases} from './chirp.js';
import {playlists,labels} from './jam.js';
import {vowels} from './singing.js';
import {lang,tr,selectLanguage,guideEntries} from './lang.js';
import {toyData} from './effects.js';
import {tricks,treats,wardrobe,bond,milestones,saveMemory,tidyName} from './memory.js';
import {clamp} from './math.js';
import {games,gameArt} from './play.js';
import {bathTools} from './bath-art.js';
import {pickTool} from './bath.js';
import {Selfie} from './selfie.js';
import {Together} from './together.js';

const $=s=>document.querySelector(s);
const glyphs={
  together:'<rect x="1" y="5" width="15" height="14" rx="4"/><path d="M16 10 22 6v12l-6-4" fill="currentColor"/><path d="M8.5 15.5C2 11 7 8 8.5 11c1.7-3 6.5 0 0 4.5Z" fill="#ec688c" stroke="#ec688c" stroke-width="1"/>',
  zoom:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  scan:'<path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M6 12h12"/><path d="M8 8h1m6 0h1m-8 8h1m6 0h1"/>',
  selfie:'<circle cx="8" cy="8" r="3.5"/><path d="M1.5 19a6.5 6.5 0 0 1 11-4.7M17.5 21c-6.5-4-4-9.6 0-6.8 4-2.8 6.5 2.8 0 6.8Z" fill="currentColor"/><path d="M18 3v6m-3-3h6"/>',
  timer:'<path d="M10 2h4m-2 0v3m6 2 2-2m-8 8V8"/><circle cx="12" cy="13" r="8.5"/><circle cx="12" cy="13" r="1.1"/>',
  auto:'<path d="M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3"/><path d="M12 6.6C12.8 10.1 13.9 11.2 17.4 12C13.9 12.8 12.8 13.9 12 17.4C11.2 13.9 10.1 12.8 6.6 12C10.1 11.2 11.2 10.1 12 6.6Z" fill="currentColor"/>',
  skip:'<path d="M5 6.7a1 1 0 0 1 1.53-.85l8.4 5.3a1 1 0 0 1 0 1.7l-8.4 5.3A1 1 0 0 1 5 17.3Z" fill="currentColor"/><path d="M19 5v14" stroke-width="3"/>',
  stop:'<rect x="5.5" y="5.5" width="13" height="13" rx="3" fill="currentColor"/>',
  more:'<path d="M6 14l6-6 6 6"/>',
  globe:'<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c-5.8 4-5.8 15 0 19 5.8-4 5.8-15 0-19Z"/>',
  speak:'<path d="M2 9h4l5-4v14l-5-4H2ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  awake:'<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 19h4m-2-8V6m-2 2 2-2 2 2"/>',
  camera:'<path d="M8.2 5.3 9.6 3.4h4.8l1.4 1.9h2.7a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3V8.3a3 3 0 0 1 3-3Z"/><circle cx="12" cy="13" r="4.25"/><circle cx="18" cy="9" r=".37"/>',
  settings:'<path d="M9.6 3.25q.3-1.42 1.61-1.42h1.58q1.35 0 1.6 1.42l.2.9q.14.59 1.67 1.47.55.32 1.2.08l1-.35q1-.43 1.77.76l.95 1.64q.67 1.14-.34 2.03l-.67.6q-.57.51-.57 1.62t.57 1.62l.67.6q1.01.89.34 2.03l-.95 1.64q-.77 1.2-1.77.76l-1-.35q-.65-.24-1.2.08-1.53.88-1.67 1.47l-.2.9q-.25 1.42-1.6 1.42h-1.58q-1.31 0-1.61-1.42l-.2-.9q-.13-.59-1.66-1.47-.55-.32-1.2-.08l-1 .35q-1 .43-1.77-.76l-.95-1.64q-.67-1.14.34-2.03l.67-.6q.56-.51.56-1.62t-.56-1.62l-.67-.6q-1.01-.89-.34-2.03l.95-1.64q.77-1.2 1.77-.76l1 .35q.65.24 1.2-.08 1.53-.88 1.66-1.47Z"/><circle cx="12" cy="12" r="3.47"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  resetLook:'<path d="M3 4v6h6M3.3 9A9 9 0 1 1 4 16"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  shake:'<rect x="6" y="2" width="12" height="20" rx="3" transform="rotate(18 12 12)"/><path d="m1.8 7 3-3M20 20l2-3M10 18l1 .3"/>',
  buzz:'<rect x="6.8" y="3" width="10.4" height="18" rx="2.7"/><path d="m3.3 6-.96 2 1.03 2-.98 2 1.01 2-1 2 .87 1.93M20.7 6l.96 2-1.03 2 .98 2-1.01 2 1 2-.87 1.93"/>',
  moon:'<path d="M21 13A9 9 0 1 1 11 3a7.46 7.46 0 0 0 10 10ZM17 3v5m-2.5-2.5h5"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.8 2.8 0 1 1 4.5 2.53c-1.23.95-1.8 1.23-1.8 2.16M12 17.4v.05"/>',
  music:'<path d="M9 17V6l12-2v11M9 9l12-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="18" cy="15.5" rx="3" ry="2.5"/>',
  motion:'<path d="M3 9h12a3.5 3.5 0 1 0-3.1-5M2 13h16a3 3 0 1 1-2.9 3.8M4 17h4a2.5 2.5 0 1 1-2.5 2.6"/>',
  arrow:'<path d="m9 5 7 7-7 7"/>',
  download:'<path d="M12 3v11m-5-4 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  tap:'<path d="M6.7 10.1a5.6 5.6 0 1 1 10.41-1.85M10.2 14V7a1.61 1.61 0 0 1 3.22 0v5.1-1.16a1.57 1.57 0 0 1 3.14-.02v1.87-1.17a1.49 1.49 0 0 1 2.98 0v1.9-.81a1.45 1.45 0 0 1 2.9.14v3.38c0 3.4-2.1 5.95-5.67 5.95h-2.56c-2.48 0-3.75-.61-5.12-2.18l-3.82-4.81a1.59 1.59 0 0 1 2.31-2.15l2.62 2.27Z" transform="translate(-1 -.4)" />',
  sun:'<circle cx="12" cy="12" r="4.57"/><path d="M12 2v1.85M2 12h1.85M12 22v-1.85M22 12h-1.85M4.93 4.9l1.32 1.3m13 13-1.32-1.3M4.93 19.1l1.32-1.3m13-13-1.32 1.3"/>',
  heart:'<path d="M12 21S2 15 2 8.3A5.4 5.4 0 0 1 12 5.75a5.4 5.4 0 0 1 10 2.55C22 15 12 21 12 21Z"/>'
};
const icon=name=>glyphs[name]?'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(name==='tap'?'1.7':'2.1')+'" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>':'';
const img=key=>'<img alt="" draggable="false" src="'+toyData[key]+'">';
const words={
  sweet:'Candy',berry:'Berry',donut:'Donut',cookie:'Cookie',feed:'Feed',play:'Play',tricks:'Tricks',
  nap:'Nap',outfit:'Dress up',dance:'Dance',sing:'Sing',plain:'None',bow:'Bow',bloom:'Daisy',phones:'Beats',glasses:'Specs',star:'Stars',
  wave:'Wave',cheer:'Cheer',beg:'Beg',peekaboo:'Peekaboo',sneeze:'Sneeze',stretch:'Stretch',
  jump:'Jump',spin:'Spin',phone:'Call',bubbles:'Bubbles',ball:'Catch',flies:'Fireflies',echo:'Echo',cups:'Cups',
  bounce:'Bounce',pairs:'Pairs',snacks:'Cravings',bath:'Bubble Bath'
};
const pictures={feed:'sweet',play:'ball',outfit:'dress',...gameArt};
const asks={ball:'Play catch?',bubbles:'Pop bubbles?',flies:'Find fireflies?',echo:'Play the drums?',
  cups:'Find the star?',bounce:'Bounce with me?',pairs:'Play pairs?',snacks:'Guess my snack?',bath:'Bath time?'};
const trayTitles={dance:'Pick a song',sing:'Sing',feed:'Pick a treat',play:'Play together',tricks:'Pick a trick',outfit:'Dress up'};
const trayOptions={...playlists,feed:treats,play:games,tricks:[...tricks,'jump','spin','phone'],outfit:wardrobe};
const controls=['feed','play','tricks','dance','sing','outfit','nap'];
const modes={
  ball:['Tap to toss or flick the ball','ball'],
  bubbles:['Pop together · Tap the sky for more','bubbles'],
  flies:['Guide Crest to a firefly with your finger','firefly'],
  echo:['Watch the drums, then copy','drum'],
  cups:['Keep an eye on the star','cup'],
  bounce:['Slide the trampoline to catch me','star'],
  pairs:['Find two of a kind','cards'],
  bath:[pickTool,'heart'],
  snacks:['Guess the treat I’m craving','berry'],
  nap:['Tap to wake up','moon'],
  dance:['Tap to add a little bounce','music'],
  sing:['Tap to sing or hold a note','music'],
  lift:['Let go for a bouncy landing','heart'],
  cuddle:['Such a good belly rub!','heart'],
  tickling:['That tickles!','heart'],
  home:['Tap the sky to drop a treat','tap']
};
const settings=[
  ['music','Music','Background music, dancing and singing','music'],
  ['motion','Shake & selfies','Shake while holding Crest for giggles. Turn your phone sideways for landscape selfies.','shake'],
  ['haptics','Haptics','Tiny taps when you play together','buzz'],
  ['awake','Keep screen awake','Screen stays on while playing','awake'],
  ['light','Hand sensor','Play Peekaboo by covering the sensor. Room light can also soften the sky.','sun'],
  ['calm','Reduced motion','Gentler movement and fewer sparkles','motion']
];

function tile(id,pic,other=false,selected=false){
  return '<button class="tile'+(other?' choice':'')+'" '+(other?'data-choice':'data-do')+'="'+id+'"'+(selected?' aria-pressed="true"':'')+'>'+(id==='sing'?micIcon():img(pic))+'<span>'+tr(words[id])+'</span></button>';
}

export class UI {
  constructor(game,scene,senses,resize,awake){
    this.awake=awake;
    this.game=game;this.scene=scene;this.senses=senses;this.resize=resize;
    this.m=game.memory;this.audio=game.sound;
    this.tray='';this.page='';this.photo=null;
    this.showing=false;this.hideTimer=0;game.inviting=true;game.showPaw=!this.m.pawKnown;
    this.welcome=$('#welcome');this.trail=$('#pawTrail');
    this.duet=$('#duet');this.singHint=$('#singHint');
    this.syllables=vowels.slice(0,5).map(word=>{
      const note=document.createElement('b');note.textContent=word;
      $('#syllables').append(note);return note;
    });
    this.player=$('#player');this.dock=$('#dock');this.curtain=$('#curtain');this.dialog=$('#dialog');
    this.content=$('#content');this.trayEl=$('#tray');this.tip=$('#toast');
    for(const o of document.querySelectorAll('[data-icon]'))o.innerHTML=icon(o.dataset.icon);
    for(const i of document.querySelectorAll('[data-art]'))i.src=toyData[i.dataset.art];
    this.install=window.crestInstall?.connect(this,tr,icon);
    if(!this.install)document.querySelector('link[rel=icon]').href=toyData.crest;
    this.outfit=new Outfit(this,icon);
    this.selfie=new Selfie(this,icon);
    this.together=new Together(this,icon);
    $('#bathTools').innerHTML=Object.entries(bathTools).map(([id,t])=>
      '<button data-bath="'+id+'" aria-pressed="false">'+t.svg+'<span></span></button>').join('');
    this.saved=true;
    this.setLanguage(this.m.lang);this.controls(false);
    document.addEventListener('click',e=>this.click(e));
    document.addEventListener('keydown',e=>this.key(e));
    window.crestBack=()=>this.back();
    window.crestPhotoResult=success=>{
      const e=$('#saveStatus');if(e)e.textContent=tr(success?'Saved to your pictures.':'Photo wasn’t saved.');
      const btn=$('[data-do="savePhoto"]');if(btn)btn.disabled=false;
    };
  }
  contact(){
    this.game.inviting=false;
    this.install?.greet();
    this.welcome.hidden=true;
    if(this.game.pawTime>=0){
      if(this.game.name==='idle')this.game.begin('idle');
      this.game.pawTime=-1;
    }
  }
  pointToMenu(){
    const g=this.game,stage=g.stage,pose=solveRig(g.pose);
    const hand=projectPoint(pose,...pose.arms[1].b);
    const fab=$('#fab');
    // Read the unscaled button once per gesture. Android's bottom inset,
    // a shifted pet and a short screen all change the curve.
    const x=stage.px(g.shownX+hand.x*g.petScale),y=stage.py(hand.y*g.petScale+pose.air+g.pathY);
    const dx=fab.offsetLeft+fab.offsetWidth*.5-x;
    const dy=fab.offsetTop+fab.offsetHeight*.5-y;
    this.trail.style.transform='translate('+x+'px,'+y+'px)';
    for(const [i,dot] of [...this.trail.children].entries()){
      const t=.19+i*.205;
      const bend=Math.min(19,stage.w-x-18)*Math.sin(t*Math.PI);
      dot.style.left=(dx*t+bend)+'px';dot.style.top=(dy*t)+'px';
    }
  }
  singAlong(){
    const j=this.game.jam;
    const {slot,phrase}=j.singer;
    const note=this.syllables[slot];
    if(note!==this.lit){
      if(this.lit){
        this.lit.classList.remove('lit');
        this.lit.textContent=vowels[this.syllables.indexOf(this.lit)];
      }
      this.lit=note;
      if(note)note.classList.add('lit');
    }
    if(note&&note.textContent!==phrase)note.textContent=phrase;
    const hide=j.count>0||j.beat>14;
    if(this.singHint.hidden!==hide)this.singHint.hidden=hide;
  }
  prompt(){
    if(this.game.singing)this.singAlong();
    this.install?.step();
    const g=this.game;
    if(this.install?.reserved()){
      if(!this.welcome.hidden)this.welcome.hidden=true;
      if(!this.trail.hidden){this.trail.hidden=true;$('#fab').classList.remove('beckon')}
      return;
    }
    if(!g.inviting&&g.pawTime<0&&this.welcome.hidden&&this.trail.hidden)return;
    const t=g.introTime%10.8;
    const tap=g.inviting&&g.pawTime<0&&(g.name==='hi'||g.name==='idle')&&t>1.174&&t<3.86&&!this.showing&&!this.open;
    if(this.welcome.hidden===tap)this.welcome.hidden=!tap;
    if(tap){
      this.welcome.style.left=g.stage.px(g.shownX)+'px';
      this.welcome.style.top=g.stage.py(2.612+g.pose.air)-30+'px';
    }
    const a=g.pawTime;
    const point=a>1.562&&a<3.19&&g.name==='idle'&&!this.showing&&!this.open;
    if(this.trail.hidden===point){
      if(point)this.pointToMenu();
      this.trail.hidden=!point;
      $('#fab').classList.toggle('beckon',point);
    }
  }
  setLanguage(value,persist=true){
    this.m.lang=value;selectLanguage(value);
    this.together.refresh();
    document.title=tr('Crest · Pocket Pet');
    $('meta[name=description]').content=tr('Meet Crest, a tiny pet who loves candy, belly rubs and dancing.');
    $('#stopSong').textContent=tr('Stop');
    $('#hangUp').setAttribute('aria-label',tr('Hang up'));
    $('#hangUp').title=tr('Hang up');
    this.player.setAttribute('aria-label',tr('Music'));
    for(const [key,label] of [['previousSong','Previous song'],['nextSong','Next song'],['endPerformance','Stop']]){
      const button=this.player.querySelector('[data-do="'+key+'"]');
      button.title=tr(label);button.setAttribute('aria-label',button.title);
    }
    this.install?.refresh();
    $('#world').setAttribute('aria-label',tr("Crest's candy garden"));
    $('#touch').setAttribute('aria-label',tr('Tap to play. Rub to pet, drag up to lift.'));
    $('#dock').setAttribute('aria-label',tr('Activities'));
    $('#bathTools').setAttribute('aria-label',tr('Bubble Bath'));
    for(const b of $('#bathTools').children)b.querySelector('span').textContent=tr(bathTools[b.dataset.bath].name);
    $('#tray .dismiss').setAttribute('aria-label',tr('Back to activities'));
    $('#dialog .dismiss').setAttribute('aria-label',tr('Close dialog'));
    $('#finishText').textContent=tr('Finish');$('[data-do="repeat"]').textContent=tr('Again');
    $('#lost').textContent=tr('Restoring the 3D scene…');
    for(const b of document.querySelectorAll('[data-do="photo"],[data-do="settings"]')){
      b.title=tr(b.dataset.do==='photo'?'Take a photo':'Settings');b.setAttribute('aria-label',b.title);
    }
    this.dock.innerHTML=controls.map(n=>tile(n,pictures[n]||n)).join('');
    for(const b of this.dock.children){
      b.title=tr(words[b.dataset.do]);b.setAttribute('aria-label',b.title);
      if(trayOptions[b.dataset.do])b.setAttribute('aria-haspopup','dialog');
    }
    $('#fab').setAttribute('aria-label',tr(this.showing?'Hide controls':'Show controls'));
    this.updateMemory(persist);this.action();
    if(this.game.gameActive){
      $('#gameName').textContent=tr(words[this.game.mode]);
      this.playGuide(this.game.play?.text||modes[this.game.mode][0]);
    }
    if(this.page==='selfie')this.selfie.translate();
    if(this.page==='settings')this.settings();
    if(this.page==='help')this.help();
    if(this.page==='phrases')this.phrases();
    if(this.tray)this.openTray(this.tray);
    this.resize();
  }
  get open(){return this.page||this.tray}
  scheduleHide(delay=5550){
    clearTimeout(this.hideTimer);
    if(!this.showing||this.game.gameActive||this.open)return;
    this.hideTimer=setTimeout(()=>{
      if(this.open||this.game.gameActive||document.hidden)return;
      if(document.activeElement?.matches?.('#dock button:focus-visible,#hud button:focus-visible'))return;
      this.controls(false);
    },delay);
  }
  controls(show){
    if(show&&(this.game.action.personal||['fetch','invite','solo','yawn','chat','phone'].includes(this.game.name)))this.game.attend();
    this.showing=show;
    if(show){
      if(this.game.pawTime>=0&&this.game.name==='idle')this.game.begin('idle');
      this.game.rememberPaw();this.game.pawTime=-1;this.game.inviting=false;
    }
    this.prompt();
    document.body.classList.toggle('immersed',!show);
    $('#hud').inert=!show||!!this.page;
    $('#dockWrap').inert=!show||!!this.page;
    const fab=$('#fab');
    fab.setAttribute('aria-expanded',String(show));
    fab.setAttribute('aria-label',tr(show?'Hide controls':'Show controls'));
    this.scheduleHide();
  }
  tuck(){
    if(this.game.gameActive||this.open)return;
    this.controls(false);
  }
  back(){
    if(this.together.back())return true;
    if(this.open){this.close();return true}
    if(this.game.name==='phone'){this.game.hangUp();return true}
    if(this.game.gameActive){this.game.endGame();return true}
    if(this.game.asleep||this.game.performing){this.game.act(this.game.name);return true}
    if(this.showing){this.tuck();return true}
    return false;
  }
  announce(t){$('#status').textContent=t}
  updateMemory(persist=true) {
    if(persist)this.saved=saveMemory(this.m);
    this.outfit.sync();
    $('#name').textContent=this.m.name;
    const scale=clamp(5.5/Array.from(this.m.name).length,.42,1);
    $('#profile').style.setProperty('--name-scale',scale);
    $('#name').style.fontSize=scale+'em';
    $('#profile').setAttribute('aria-label',this.m.name+' · '+this.m.candies+' '+tr(this.m.candies===1?'treat eaten':'treats eaten')+' · '+tr('Friendship level {0}',bond(this.m).level)+'. '+tr('Open profile'));
    $('#level').textContent=tr('Lv.')+' '+bond(this.m).level;
    $('#candies').textContent=this.m.candies.toLocaleString(lang);
    $('#candyCard').title=tr('Treats eaten');
    document.body.classList.toggle('calm',this.m.calm);
  }
  setGuide(msg,glyph){
    $('#guideText').textContent=tr(msg);$('#guideIcon').innerHTML=icon(glyph);
  }
  positionInvite(){
    const bubble=$('#invitation');
    if(bubble.hidden)return;
    const g=this.game,s=g.stage;
    const y=s.py(2.675)-bubble.offsetHeight-20;
    bubble.style.left=clamp(s.px(g.x),bubble.offsetWidth*.5+14,s.w-.5*bubble.offsetWidth-14)+'px';
    bubble.style.top=Math.max(16,y)+'px';
  }
  action(){
    const g=this.game;
    const wish=g.name==='invite'&&g.action.wish;
    $('#hangUp').hidden=g.name!=='phone';
    if(g.name==='phone')this.announce(tr('{0} is calling {1}.',g.memory.name,g.action.call.guest.name));
    const invitation=$('#invitation');
    invitation.hidden=!wish;
    if(wish) {
      invitation.dataset.game=wish;
      invitation.innerHTML=img(pictures[wish]||wish)+'<span>'+tr(asks[wish])+'</span>';
      invitation.setAttribute('aria-label',tr(asks[wish])+' '+tr(words[wish]));
      this.announce(tr('{0} asks to play {1}.',this.m.name,tr(words[wish])));
      this.positionInvite();
    }
    document.body.classList.toggle('sleeping',g.asleep);
    for(const id of ['dance','sing','nap']){
      const btn=this.dock.querySelector('[data-do="'+id+'"]'),active=g.name===id;
      btn.setAttribute('aria-pressed',String(active));btn.querySelector('span').textContent=tr(active&&id==='nap'?'Wake':words[id]);
      btn.title=btn.querySelector('span').textContent;btn.setAttribute('aria-label',btn.title);
    }
    document.body.classList.toggle('performing',g.performing);
    document.body.classList.toggle('singing',g.singing);
    this.player.hidden=!g.performing;
    this.duet.hidden=!g.singing;
    this.singHint.textContent=tr(modes.sing[0]);
    if(g.singing)this.singAlong();
    if(g.performing){
      const title=g.jam.chart?.title||tr(labels[g.jam.song]);
      $('#trackTitle').textContent=title;
      const picker=this.player.querySelector('[data-do=pickSong]');
      picker.title=tr('Pick a song');
      picker.setAttribute('aria-label',title+' · '+picker.title);
      this.announce(title);
    }
    const key=g.gameActive?g.mode:g.name;
    const help=modes[key]||(g.feelings.bored>.4?['Tap a paw for a high five','tap']:
        this.m.intro?['Rub to pet or drag up to lift','tap']:modes.home);
    this.setGuide(...help);
    const tip=g.mode==='bath'?(g.play?.text||pickTool):g.performing?help[0]:'Tap to play. Rub to pet, drag up to lift.';
    $('#touch').setAttribute('aria-label',tr(tip));
    $('meta[name=theme-color]').content=g.asleep?'#232758':'#ffb4c9';
  }
  mode(mode,score){
    const active=mode!=='home',changed=document.body.dataset.mode!==mode;
    document.body.dataset.mode=mode;
    document.body.classList.toggle('playing',active);$('#modeBar').hidden=!active;
    $('#gameTip').hidden=!active;
    $('#bathTools').hidden=mode!=='bath';
    if(changed&&mode==='bath')this.bathTool(null);
    $('#playScore').textContent=score;
    if(changed){
      // The play rail would cover an outstretched paw on a narrow phone.
      // Leave just the FAB available until the player opens it again.
      this.controls(!active&&this.game.name!=='highFive');
      $('#gameName').textContent=active?tr(words[mode]):'';
      $('#gameTip button').hidden=mode!=='echo';
      this.playGuide(active?modes[mode][0]:'');
      this.tip.hidden=true;
    }else if(active&&!this.m.calm){
      $('.playScore').animate([{transform:'scale(1)'},{transform:'scale(1.19) rotate(-5deg)'},{transform:'scale(1)'}],{duration:280});
    }
    this.action();this.announce(active?tr(words[mode])+', '+score:tr('Back in the garden'));
  }
  bathTool(tool){
    for(const b of $('#bathTools').children)b.setAttribute('aria-pressed',String(b.dataset.bath===tool));
  }
  playGuide(msg){
    if($('#playHint').textContent!==tr(msg))$('#playHint').textContent=tr(msg);
    if(this.game.mode==='bath')$('#touch').setAttribute('aria-label',tr(msg));
  }
  fed(){
    if(!this.m.intro){this.m.intro=true;this.updateMemory()}
    if(!this.m.calm)$('#candyCard').animate([{transform:'scale(1)'},{transform:'scale(1.24) rotate(-5deg)'},{transform:'scale(1)'}],{duration:388});
  }
  hint(text,key='star'){
    clearTimeout(this.timer);
    this.tip.replaceChildren();
    if(toyData[key]){
      const im=new Image();im.src=toyData[key];im.alt='';this.tip.append(im);
    }
    this.tip.append(document.createTextNode(text));this.tip.hidden=false;
    this.timer=setTimeout(()=>{this.tip.hidden=true},2050);
  }
  navigate(page,title) {
    if(this.page==='selfie'&&page!=='selfie')this.selfie.close();
    // A picture can be taken with a second finger during a rinse.
    // Once the modal covers the tub, end any captured tool stroke.
    if(this.game.mode==='bath'&&this.game.driver!==null)this.game.up(0,0,true,this.game.driver);
    this.page=page;
    this.curtain.hidden=false;this.dialog.dataset.page=page;
    $('#dialogTitle').textContent=tr(title);this.dialog.scrollTop=0;
    for(const n of ['#hud','#dockWrap','#touch','#modeBar','#gameTip','#bathTools','#fab','#player'])$(n).inert=true;
    if(document.documentElement.matches(':focus-within'))this.dialog.querySelector('.dismiss').focus({preventScroll:true});
  }
  close(refocus=true) {
    if(this.page==='together')this.together.closed();
    if(this.page==='selfie')this.selfie.close();
    const trigger=this.trigger;
    if(this.tray==='outfit')this.outfit.refreshIcon();
    this.page=this.tray='';this.trigger=null;
    this.curtain.hidden=this.trayEl.hidden=true;
    this.photo=null;this.content.replaceChildren();$('#choices').replaceChildren();
    $('#dockWrap').classList.remove('hidden');
    for(const n of ['#hud','#dockWrap','#touch','#modeBar','#gameTip','#bathTools','#fab','#player'])$(n).inert=false;
    document.body.classList.remove('selecting');
    this.controls(this.showing);
    if(refocus&&trigger?.isConnected)trigger.focus({preventScroll:true});
    this.resize();
  }
  openTray(key){
    this.tray=key;this.trayEl.dataset.tray=key;this.trayEl.hidden=false;
    const playing=key===this.game.name&&this.game.performing?this.game.jam.song:null;
    $('#trayLabel').textContent=tr(playing&&key==='dance'?'Music':trayTitles[key]);
    $('#stopSong').hidden=!playing;
    $('#dockWrap').classList.add('hidden');
    document.body.classList.add('selecting');
    const choices=$('#choices');
    if(key==='outfit'){
      this.outfit.show();
      if(this.trigger?.matches(':focus-visible'))choices.querySelector('.lookTabs [aria-pressed=true]').focus({preventScroll:true});
      return;
    }
    choices.innerHTML=trayOptions[key].map(id=>{
      if(playlists[key])return '<button class="tile choice song" data-choice="'+id+'" aria-pressed="'+(playing===id)+'">'+songIcon(id)+'<span>'+tr(labels[id])+'</span></button>';
      const art=key==='tricks'?'pose-'+id:pictures[id]||id;
      return tile(id,art,true);
    }).join('');
    if(key==='tricks')choices.querySelector('[data-choice=phone]').setAttribute('aria-label',tr('Call a friend'));
    const r=this.game.relationship;
    const favourite=key==='feed'?r.favouriteTreat:key==='sing'?r.favouriteSong:key==='play'?r.favouriteGame:null;
    if(favourite){
      const tile=choices.querySelector('[data-choice="'+favourite+'"]');
      tile.classList.add('favourite');
      tile.setAttribute('aria-description',tr('My favorite!'));
      tile.insertAdjacentHTML('beforeend','<i class="favouriteMark" aria-hidden="true">'+icon('heart')+'</i>');
    }
    if(key==='dance'&&this.audio.guitars.rock.chart)
      choices.querySelector('[data-choice=rock] span').textContent=this.audio.guitars.rock.chart.title;
    this.resize();
    if(this.trigger?.matches(':focus-visible'))choices.querySelector('button').focus({preventScroll:true});
  }
  choose(id){
    const mode=this.tray;
    this.close(false);
    if(mode!=='play')this.tuck();
    if(playlists[mode]&&this.game.jam?.song!==id){
      if(this.game.name===mode){
        this.game.changeSong(playlists[mode].indexOf(id)-playlists[mode].indexOf(this.game.jam.song));
      }else this.game.act(mode,{song:id});
    }
    if(mode==='tricks')this.game.act(id);
    if(mode==='feed'){
      this.m.snack=id;this.updateMemory();
      const direction=this.game.x>0?-1:1;
      this.game.drop(direction*this.game.stage.limit*.72,2.638,id);
    }
    if(mode==='play')this.game.startGame(id);
  }
  async changeSetting(key){
    if(key==='motion'&&['ask','denied'].includes(this.senses.status))this.m.motion=true;
    else this.m[key]=!this.m[key];
    if(key==='awake')this.awake.request();
    if(key==='music')this.audio.setMusic(this.m.music,this.game.action.time);
    if(key==='calm'&&this.m.calm)this.m.motion=false;
    if(['motion','light','calm'].includes(key)){
      if(!this.m.light)this.game.dim=0;
      const request=this.senses.start(key==='motion');
      this.updateMemory();this.refreshSwitches();
      await request;
    }
    this.updateMemory();this.refreshSwitches();
    if(key==='haptics'&&this.m.haptics)this.game.buzz(2);
  }
  refreshSwitches(){
    if(this.page!=='settings')return;
    for(const b of this.content.querySelectorAll('[data-option]')){
      const key=b.dataset.option;
      b.setAttribute('aria-checked',String(this.m[key]&&!b.disabled));
    }
    this.refreshSensors(this.senses.status);this.refreshAwake();
  }
  refreshSensors(status){
    const row=$('#sensorStatus');if(!row)return;
    const option=this.content.querySelector('[data-option="motion"]');
    option.setAttribute('aria-checked',String(this.m.motion&&!option.disabled&&['active','starting','unavailable'].includes(status)));
    option.setAttribute('aria-busy',String(status==='requesting'));
    const text={ask:'Allow motion for shakes and landscape selfies.',
      requesting:'Waiting for Chrome to allow motion…',
      starting:'Listening for motion…',denied:'Motion is blocked. Check Chrome’s motion sensor permissions.',unavailable:'No movement detected. Check sensor access.',off:''};
    row.hidden=!this.m.motion||!this.senses.hasMotion||!status||status==='off'||status==='active';
    row.querySelector('small').textContent=tr(text[status]||'');
    const button=row.querySelector('button');
    button.hidden=status==='starting'||status==='requesting';
    button.textContent=tr(status==='ask'?'Allow':'Retry');
  }
  settings(){
    this.navigate('settings','Settings');
    const hardware=this.senses;
    this.content.innerHTML='<label class="line language" for="language"><span class="glyph">'+icon('globe')+'</span><span class="label">'+tr('Language')+'</span><select id="language">'+
      ['auto','en','nl','pt-PT'].map((code,i)=>'<option value="'+code+'" '+(this.m.lang===code?'selected':'')+'>'+[tr('Automatic'),'English','Nederlands','Português (Portugal)'][i]+'</option>').join('')+'</select></label>'+
      settings.filter(([id])=>id!=='light'||hardware.hasLight||hardware.hasProximity).map(([id,label,desc,ico])=>{
      const off=id==='motion'&&!hardware.hasMotion||id==='haptics'&&!hardware.hasHaptics||id==='awake'&&!this.awake.api;
      return '<button class="setting" data-option="'+id+'" role="switch" '+(off?'disabled':'')+' aria-label="'+tr(label)+'"><span class="glyph">'+icon(ico)+'</span><span class="label">'+tr(label)+'<small>' +tr(off?'Unavailable on this device':desc)+'</small></span><i class="switch"></i></button>'+
        (id==='music'?'<div class="line guitarTrack"><span class="glyph">'+songIcon('rock')+'</span>'+
          '<span class="label">'+tr('Guitar track')+'<small id="guitarTitle"></small></span>'+
          '<button class="tiny" data-do="guitarFile"></button><input id="guitarFile" type="file" accept=".mp3,audio/mpeg" hidden></div>'+
          '<small role="status" id="guitarStatus"></small>':'')+
        (id==='motion'?'<div class="sensorStatus" id="sensorStatus" hidden><small></small><button class="tiny" data-do="retryMotion"></button></div>':'');
    }).join('')+
      '<button class="line" data-do="phrases"><span class="glyph">'+icon('speak')+'</span><span class="label">'+tr('Alien phrasebook')+'</span><span class="arrow">'+icon('arrow')+'</span></button>'+
      '<button class="line" data-do="help"><span class="glyph">'+icon('help')+'</span><span class="label">'+tr('How to play')+'</span><span class="arrow">'+icon('arrow')+'</span></button>'+
      '<button class="line" data-do="profile"><span class="glyph">'+icon('heart')+'</span><span class="label">'+tr('Profile & stickers')+'</span><span class="arrow">'+icon('arrow')+'</span></button>'+
      '<p class="fine">'+tr(this.saved?'Progress stays on this device.':'Storage is blocked. This visit won’t be saved.')+'</p>';
    $('#language').addEventListener('change',e=>this.setLanguage(e.target.value));
    this.guitarSetting();
    $('#guitarFile').onchange=e=>{
      const file=e.target.files[0];
      if(file)this.changeGuitar(file);
      e.target.value='';
    };
    this.install?.settings();
    this.refreshSwitches();
  }
  guitarSetting(){
    const a=this.audio,local=a.guitars.rock!==a.bundledGuitar;
    $('#guitarTitle').textContent=local?tr('{0} · On this device',a.guitars.rock.chart.title):
      a.guitars.rock.chart?.title||tr('Choose a Crest guitar MP3');
    $('[data-do=guitarFile]').textContent=tr(local?'Reset':'Choose');
  }
  async changeGuitar(file){
    const button=$('[data-do=guitarFile]'),status=$('#guitarStatus');
    button.disabled=true;status.textContent='';
    try{
      if(!await this.audio.setGuitar(file)){
        status.textContent=tr('Choose a Crest MP3 with guitar cues.');return;
      }
      if(this.game.jam?.song==='rock')this.game.changeSong(0);
      if(this.page==='settings')this.guitarSetting();
    }catch{status.textContent=tr('Couldn’t save the track on this device.')}
    finally{button.disabled=false}
  }
  refreshAwake(){
    const el=$('[data-option="awake"] small');if(!el)return;
    el.textContent=tr(({active:'Screen stays on while playing',unsupported:'Unavailable on this device',
      denied:'Chrome couldn’t keep the screen on',asking:'Checking screen access…'})[this.awake.status]||'Screen may turn off');
  }
  phrases(){
    this.navigate('phrases','Alien phrasebook');
    this.content.innerHTML='<p>'+tr('Tap a phrase to hear it.')+'</p><div class="vocab">'+Object.entries(phrases).map(([k,[word,meaning,,art]])=>
      '<button class="line" data-word="'+k+'">'+img(art)+'<span class="label">'+word+'<small>'+tr(meaning)+'</small></span><span class="glyph">'+icon('speak')+'</span></button>').join('')+'</div>';
  }
  profile(){
    this.navigate('profile','Best friends');
    this.outfit.refreshIcon(true);
    const m=this.m,{level,progress,goal,pct}=bond(m);
    this.content.innerHTML='<div class="bond"><a class="portrait" download="Crest.png" aria-label="'+tr('Save icon')+'" href="'+this.outfit.art.toDataURL('image/png')+'"><img alt="" src="'+this.outfit.small+'"><span>'+icon('download')+'</span></a><div class="bondText"><b>'+tr('Friendship level {0}',level)+'</b><div class="bar"><span style="width:'+pct+'%"></span></div><small>'+progress+' / '+goal+' '+tr('hearts')+'</small><small>'+m.candies+' '+tr(m.candies===1?'treat eaten':'treats eaten')+'</small></div></div>'+
      '<label for="nickname">'+tr('Pet name')+'</label><form class="form-row"><input id="nickname" maxlength="12" autocomplete="off" placeholder="Crest"><button type="submit" class="primary">'+tr('Save')+'</button></form>'+
      '<h3>'+tr('Sticker book')+'</h3><ul class="collection">'+milestones.map(([pic,name,unlock,desc])=>'<li class="'+(unlock(m)?'on':'off')+'">'+img(pic)+'<b>'+tr(name)+'</b><small>'+tr(unlock(m)?'Collected':desc)+'</small></li>').join('')+'</ul>'+
      '<button class="line" data-do="help"><span class="glyph">'+icon('help')+'</span><span class="label">'+tr('How to play')+'</span><span class="arrow">'+icon('arrow')+'</span></button>';
    $('#nickname').value=m.name;
    this.content.querySelector('form').addEventListener('submit',e=>{
      e.preventDefault();this.audio.pop(.841);
      m.name=tidyName($('#nickname').value);this.updateMemory();
      this.close();this.hint(tr('Hello, {0}!',m.name),'heart');
      if(!this.game.busy&&!this.game.asleep)this.game.act('wave');
    });
  }
  help(){
    this.navigate('help','How to play');
    this.content.innerHTML=guideEntries().map(([pic,name,desc])=>'<div class="help-block">'+img(pic)+'<div><b>'+name+'</b><p>'+desc+'</p></div></div>').join('');
  }
  takePhoto(){
    const frame=this.scene.photo();
    this.photo=frame.toDataURL('image/png');
    this.audio.puff(.167,4764,.071);this.audio.puff(.182,2964,.085,.081);
    this.game.buzz(2);
    if(!this.m.calm)$('#flash').animate([{opacity:.67},{opacity:0}],{duration:307});
    this.navigate('photo','Camera');
    this.content.innerHTML='<div class="photoModes"><button aria-pressed="true" data-do="retake">'+icon('camera')+tr('Snapshot')+'</button>'+
      '<button data-do="selfie">'+icon('selfie')+tr('Selfie')+'</button></div>'+
      '<img class="photo" id="shot" alt="'+tr('Snapshot of your pet')+'"><div class="photo-actions"><button class="pill" data-do="retake">'+tr('Retake')+'</button>'+
      (window.CrestDevice?'<button class="primary" data-do="savePhoto">'+icon('download')+tr('Save')+'</button>':'<a class="primary" id="download" download="Crest-'+Date.now()+'.png">'+icon('download')+tr('Save')+'</a>')+
      '</div><p class="fine" id="saveStatus" role="status"></p>';
    $('#shot').src=this.photo;
    if($('#download'))$('#download').href=this.photo;
  }
  click(e){
    const el=e.target.closest('button,a');
    if(!el||el.disabled)return;
    const key=el.dataset.do;
    if(el.dataset.pair){this.together.click(el.dataset.pair);return}
    if(key==='selfie'){this.selfie.open();return}
    if(this.page==='selfie'&&key!=='close'){this.selfie.click(el);return}
    if(el.dataset.bath){
      // A pointer starts a drag on press. The native click is only needed
      // for a keyboard or an accessibility activation.
      if(e.detail===0&&this.game.mode==='bath')this.game.play.extra.choose(el.dataset.bath);
      return;
    }
    if(el.dataset.word){
      this.audio.say(el.dataset.word,.352,1,0,true);
      if(!this.m.calm)el.querySelector('.glyph').animate([{scale:1},{scale:1.28},{scale:1}],{duration:415});
      return;
    }
    if(key==='invite'){
      if(this.game.name!=='invite'||this.game.action.wish!==el.dataset.game)return;
      this.game.startGame(el.dataset.game);
      this.audio.say('found',.27,1.041);return;
    }
    if(key==='hangUp'){
      if(this.game.name==='phone'){
        this.game.hangUp();
        this.announce(tr('Call ended.'));
      }
      return;
    }
    if(key!=='toggle')this.game.attend();
    if(this.tray==='outfit'&&(el.dataset.look||el.dataset.lookTab||el.dataset.lookTool)){
      this.outfit.tap(el);return;
    }
    if(!el.dataset.choice)this.audio.pop(.97,.062,.088);
    if(el.dataset.option){this.changeSetting(el.dataset.option);return}
    if(el.dataset.choice){this.choose(el.dataset.choice);return}
    if(!key)return;
    if(key==='toggle'){
      if(this.tray)this.close(false);
      this.controls(!this.showing);this.game.buzz(0);return;
    }
    if(key==='close'){this.close();return}
    if(key==='guitarFile'){
      if(this.audio.guitars.rock===this.audio.bundledGuitar)$('#guitarFile').click();
      else this.changeGuitar(null);
      return;
    }
    if(key==='retryMotion'){this.senses.start(true);return}
    if(key==='savePhoto'){
      if(!this.photo)return;
      el.disabled=true;$('#saveStatus').textContent=tr('Saving…');
      window.CrestDevice.savePicture(this.photo.split(',')[1]);return;
    }
    if(key==='retake'){this.takePhoto();return}
    if(key==='finish'){this.game.endGame();return}
    if(key==='repeat'){this.game.repeatEcho();return}
    if(this.tray)this.close(false);
    if(!this.open)this.trigger=el;
    if(key==='together'){this.together.open();return}
    if(key==='photo'){this.takePhoto();return}
    if(['settings','profile','help','phrases'].includes(key)){this[key]();return}
    if(this.game.asleep&&key!=='nap')this.game.act('wake');
    if(key==='previousSong'||key==='nextSong'){
      this.game.changeSong(key==='nextSong'?1:-1);
      this.tuck();return;
    }
    if(key==='pickSong'&&this.game.performing){
      this.openTray(this.game.name);return;
    }
    if(key==='stopSong'||key==='endPerformance'){
      if(this.game.performing)this.game.act(this.game.name);
      this.tuck();return;
    }
    if(key==='nap'){this.game.act(key);this.tuck();return}
    if(trayOptions[key]){
      if(key==='outfit'||key==='tricks'){
        if(key==='outfit')this.outfit.tab='coat';
        if(this.game.performing)this.game.act(this.game.name);
        if(this.game.treats.length)this.game.act('idle');
      }
      this.openTray(key);
    }
  }
  key(e){
    if(e.key==='Escape'){if(this.back())e.preventDefault();return}
    if(this.together.match){this.together.match.key(e);return}
    if(this.page==='selfie'&&this.selfie.key(e))return;
    if(e.key==='Tab'&&this.page){
      const elems=[...this.dialog.querySelectorAll('button:not([disabled]),a[href],input,select,[tabindex="0"]')].filter(o=>o.getClientRects().length);
      const first=elems[0],last=elems.at(-1);
      if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault()}
      else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault()}
      return;
    }
    if(this.page||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
    if(e.code==='Space'&&document.activeElement.matches('button,a'))return;
    const g=this.game;
    if(this.tray&&e.key!=='Escape')return;
    const map={ArrowUp:'jump',KeyW:'wave',KeyD:'dance',KeyN:'nap',KeyP:'peekaboo',KeyS:'spin'};
    if(g.performing&&(e.code==='ArrowRight'||e.code==='ArrowLeft')){
      g.changeSong(e.code==='ArrowRight'?1:-1);
    }else if(g.gameActive&&['Digit1','Digit2','Digit3'].includes(e.code)){
      if(g.mode==='bath')g.play.extra.choose(Object.keys(bathTools)[Number(e.code.at(-1))-1]);
      else g.toyDown((Number(e.code.at(-1))-2)*g.stage.spread,g.stage.tableY);
    }else if(e.code==='Space'){
      if(g.mode==='bubbles'&&g.bubbles.length){const b=g.bubbles[0];g.toyDown(b.x,b.y)}
      else if(g.ball)g.tossTo(g.x,1.24);
      else if(g.mode==='flies'){const b=g.play.bugs[0];if(b)g.toyDown(b.x,b.y)}
      else if(g.mode==='echo')g.repeatEcho();
      else if(g.gameActive)return;
      else if(g.performing)g.jam.input(0,1.142);
      else g.drop(g.x>0?-.63:.63,2.821);
    }else if(map[e.code])g.act(map[e.code]);
    else if(e.code==='KeyT'){this.controls(true);this.openTray('tricks')}
    else if(e.code==='KeyM')this.controls(!this.showing);
    else if(e.code==='KeyC')this.takePhoto();
    else return;
    e.preventDefault();
  }
}
// The menu microphone mirrors the prop on stage.
function micIcon(id='sing',menu=true){
  const name='mic-'+id+(menu?'-rail':'-art');
  const paint=id==='groove'?['#c8afff','#8c64ed','#6940b6']:id==='skip'?['#ffdc76','#ffaf3d','#ea614b']:['#ffc1d0','#fa669f','#c83069'];
  return '<svg aria-hidden="true" viewBox="0 0 64 64"><defs><linearGradient id="'+name+'"><stop stop-color="'+paint[0]+'"/><stop offset=".46" stop-color="'+paint[1]+'"/><stop offset="1" stop-color="'+paint[2]+'"/></linearGradient></defs>'+
    '<g transform="rotate(35 32 32)"><path d="M23 27h18l-3.1 30q-5.9 6-11.8 0Z" fill="url(#'+name+')"/><path d="M25 35H39M27 54H37" stroke="#fff0bc" stroke-width="3"/><circle cx="32" cy="21" r="15.6" fill="url(#'+name+')"/><path d="M17 20Q32 24 47 20" fill="none" stroke="#fff0bc" stroke-width="3"/><circle cx="27" cy="13" r="3" fill="#fffdf3" opacity=".8"/><rect x="30" y="39" width="4" height="9" rx="2" fill="#fff9dd"/></g>'+
    '<path fill="#ffbf41" d="m13 7 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path fill="'+paint[1]+'" d="M50 40q0 7 7 8-7 0-7 8-1-8-7-8 7-1 7-8Z"/></svg>';
}
function songIcon(id){
  if(playlists.sing.includes(id))return micIcon(id,false);
  if(id==='dance'||id==='drumset')return img(id==='dance'?'dance':'drum');
  const paint={rock:['#f35a85','#d33968'],adios:['#aa79ef','#7951c4'],pretender:['#51b7f0','#3479c1']}[id];
  if(paint)return '<svg viewBox="0 0 64 64"><g transform="rotate(-46 32 32)"><path fill="'+paint[0]+'" stroke="'+paint[1]+'" stroke-width="2" d="M25 19C13 20 1 11-2 28s10 21 21 16 15 3 19-4Q29 36 32 30Q28 24 38 22Q32 17 25 19Z"/><rect x="17" y="28" width="48" height="7" rx="3" fill="#613568"/><rect x="58" y="26" width="12" height="11" rx="4" fill="#fec252"/><path d="M12 24v14m8-13v13" stroke="white" stroke-width="4"/><circle cx="7" cy="27" r="3" fill="#ffe5aa"/></g></svg>';
  return '<svg viewBox="0 0 64 64"><defs><linearGradient id="danceglow" x2="0.5" y2="1"><stop stop-color="#b779ff"/><stop offset="1" stop-color="#5643a1"/></linearGradient></defs><circle cx="32" cy="32" r="26" fill="url(#danceglow)"/><circle cx="32" cy="32" r="20" fill="#493481"/><path d="M10 33h8l5-12 5 25 7-34 7 28 4-9h9" fill="none" stroke="#69ffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
