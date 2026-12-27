import {tr} from './lang.js';
import {wardrobe} from './memory.js';
import {styles,palette,original,labels,portraitKey,christmasYear,festive,holiday,coversHorns} from './looks.js';
import {portraits,padArt,iconCanvas} from './portrait.js';
import {pick} from './math.js';

const categories={coat:'Body',horns:'Horns',print:'Pads',hat:'Extras'};
const extras={plain:'None',bow:'Bow',bloom:'Daisy',phones:'Beats',glasses:'Specs',star:'Stars'};
const nameOf=(key,id)=>tr(key==='hat'?extras[id]:labels[id]);
const everyday={festive:'everyday',season:0};
const originalLook={...original,hat:'plain',...everyday};
const itemsFor=key=>key==='hat'?wardrobe:key==='festive'?festive:styles[key];
function apply(m,key,id,year){
  if(key==='festive'){
    if(year&&id!=='everyday'){m.festive=id;m.season=year}
    else Object.assign(m,everyday);
  }else{
    if(key==='hat'||(key==='horns'||key==='hornColor')&&coversHorns(m.festive))Object.assign(m,everyday);
    m[key]=id;
  }
  return m;
}
const tree='<svg viewBox="0 0 32 32" width="23" height="23" aria-hidden="true"><rect x="14" y="23" width="4" height="7" rx="1" fill="#9d593c"/><path d="M16 4 6 16h4L3 25q13 3 26 0l-7-9h4Z" fill="#128566" stroke="#fff9ee" stroke-width="1.6" stroke-linejoin="round"/><circle cx="11" cy="21" r="2.4" fill="#ff5468"/><circle cx="19" cy="15" r="2.4" fill="#ffe793"/><circle cx="21" cy="23" r="2" fill="#ff879f"/><path d="m16 0 2 4 4 1-3 3 .6 4L16 10l-4 2 .8-4L10 5l4-1Z" fill="#ffc638" stroke="#ffe794"/></svg>';
const dice='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" transform="rotate(-12 12 12)"/><path d="M7 9h.1m7.9-2h.1M12 12h.1M9 17h.1m7.9-2h.1" stroke-width="3.1" stroke-linecap="round"/></svg>';
const box=()=>document.querySelector('#choices');
const attrs=(key,id,m)=>' data-look="'+key+'" data-choice="'+id+'" aria-pressed="'+(m[key]===id)+'" aria-label="'+nameOf(key,id)+'" title="'+nameOf(key,id)+'"';
const colorNames={coat:'Body color',padColor:'Pad color',hornColor:'Horn color'};
function colors(key,m){
  return '<div class="paints '+key+'" role="group" aria-label="'+tr(colorNames[key])+'">'+styles[key].map(id=>{
    const [low,mid,high,shine]=palette[id];
    return '<button'+attrs(key,id,m)+' style="--deep:'+low+';--mid:'+mid+';--light:'+high+';--shine:'+shine+'"><i></i></button>';
  }).join('')+'</div>';
}
function furOptions(m){
  return '<div class="furOptions" role="group" aria-label="'+tr('Fur')+'">'+
    '<span>'+tr('Fur')+'</span>'+styles.fur.map(id=>
      '<button'+attrs('fur',id,m)+'>'+nameOf('fur',id)+'</button>').join('')+'</div>';
}
function portraitsOf(ui,key){
  const m=ui.m,items=itemsFor(key),year=christmasYear();
  const images=key==='print'?items.map(id=>padArt(m,id)):portraits(ui.scene,items.map(id=>apply({...m},key,id,year)),key==='festive'?158:108).map(c=>c.toDataURL());
  return '<div class="examples '+key+'">'+items.map((id,i)=>
    '<button'+attrs(key,id,m)+'><img alt="" src="'+images[i]+'"></button>').join('')+'</div>';
}
function selection(key,m){
  const name=nameOf(key,m[key]);
  if(key==='horns'&&m.horns!=='smooth')return name+' · '+nameOf('hornColor',m.hornColor);
  if(key==='print')return name+' · '+nameOf('padColor',m.padColor);
  return name;
}
export class Outfit {
  constructor(ui,icon){
    this.ui=ui;this.icon=icon;this.tab='coat';
    this.year=christmasYear();
    this.defaultIcon=document.querySelector('link[rel=icon]').href;
    this.watchCalendar();
    window.addEventListener('pageshow',()=>this.watchCalendar());
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden)this.watchCalendar();
      if(document.hidden&&ui.tray==='outfit')this.refreshIcon();
      if(!document.hidden&&ui.tray!=='outfit'&&this.pendingRefresh){
        this.pendingRefresh=false;this.refreshIcon(ui.page==='profile');
      }
    });
  }
  watchCalendar(){
    // Recheck local midnight, including a change of time zone while away.
    clearTimeout(this.calendar);
    const now=new Date(),year=christmasYear(now);
    if(year!==this.year){
      this.year=year;
      const {ui}=this,m=ui.m;
      if(m.season&&m.season!==year){
        Object.assign(m,holiday(m,year));ui.updateMemory();
        this.refreshIcon(ui.page==='profile');
      }
      if(ui.tray==='outfit')this.show();
    }
    const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
    this.calendar=setTimeout(()=>this.watchCalendar(),Math.min(60000,midnight-now+10));
  }
  show(){
    if(!this.year&&this.tab==='festive')this.tab='coat';
    const {ui,icon}=this,m=ui.m,key=this.tab;
    const frame=box();
    const tools='<button data-look-tool="reset" aria-label="'+tr('Reset look')+'" title="'+tr('Reset look')+'">'+icon('resetLook')+'</button>'+
      '<button data-look-tool="shuffle" aria-label="'+tr('Surprise me')+'" title="'+tr('Surprise me')+'">'+dice+'</button>';
    const tabs=Object.entries(categories).map(([k,label])=>'<button data-look-tab="'+k+'" aria-pressed="'+(key===k)+'">'+tr(label)+'</button>').join('')+
      (this.year?'<button data-look-tab="festive" aria-label="'+tr('Christmas')+'" title="'+tr('Christmas')+'" aria-pressed="'+(key==='festive')+'">'+tree+'</button>':'');
    frame.innerHTML='<div class="lookTools">'+tools+'</div><div class="lookTabs'+(this.year?' december':'')+'" role="group" aria-label="'+tr('Dress up')+'">'+tabs+'</div>'+
      '<div class="lookOptions"></div><div class="description"><b aria-live="polite"></b>'+(key==='festive'?'<small>'+tr('6 Dec – 6 Jan')+'</small>':'')+'</div>';
    const options=frame.querySelector('.lookOptions');
    if(key==='coat'){
      options.innerHTML=colors(key,m);
      frame.querySelector('.description').insertAdjacentHTML('beforeend',furOptions(m));
    }
    if(key==='horns')options.innerHTML=portraitsOf(ui,key)+colors('hornColor',m);
    if(key==='print')options.innerHTML=portraitsOf(ui,key)+colors('padColor',m);
    if(key==='hat'||key==='festive')options.innerHTML=portraitsOf(ui,key);
    this.mark();
    ui.resize();
  }
  mark(){
    const {m}=this.ui,key=this.tab;
    const root=box();
    const description=root.querySelector('.description b');
    if(!description)return;
    const covered=key==='hat'&&m.season||key==='horns'&&coversHorns(m.festive);
    description.textContent=selection(covered?'festive':key,m);
    for(const b of root.querySelectorAll('[data-look]')){
      const {look,choice}=b.dataset;
      b.setAttribute('aria-pressed',String(!covered&&m[look]===choice));
      if(look==='hornColor')b.disabled=m.horns==='smooth';
    }
  }
  tap(el){
    const {ui}=this,{game:g,m}=ui;
    const {lookTab,lookTool,look,choice}=el.dataset;
    if(this.year!==christmasYear()){this.watchCalendar();return}
    if(lookTab){
      this.tab=lookTab;ui.audio.pop(1.11,.062,.086);this.show();
      box().querySelector('[data-look-tab="'+lookTab+'"]').focus({preventScroll:true});
      return;
    }
    if(lookTool==='reset')Object.assign(m,originalLook);
    else if(lookTool==='shuffle'){
      if(this.tab==='festive')apply(m,'festive',pick(festive.slice(1).filter(id=>id!==m.festive)),this.year);
      else Object.assign(m,everyday);
      m.coat=pick(styles.coat.filter(k=>k!==m.coat));
      m.fur=pick(styles.fur);
      m.horns=pick(styles.horns);m.hat=pick(wardrobe);
      m.hornColor=pick(styles.hornColor.filter(k=>k!==m.coat));
      m.padColor=pick(styles.padColor.filter(k=>k!==m.coat));
      m.print=pick(styles.print);
    }else if(look){
      if(!itemsFor(look)?.includes(choice)||look==='festive'&&!this.year)return;
      apply(m,look,choice,this.year);
    }else return;
    ui.updateMemory();
    if(lookTool||look==='hornColor'||look==='padColor'){
      this.show();
      const selector=lookTool?'[data-look-tool="'+lookTool+'"]':'[data-look="'+look+'"][data-choice="'+choice+'"]';
      box().querySelector(selector)?.focus({preventScroll:true});
    }else this.mark();
    g.feelings.notice('dress');g.buzz(0);
    if(lookTool)ui.audio.sparkle(.936);else ui.audio.pop(1.07+Math.random()*.37,.082,.14);
    const feet=this.tab==='print';
    g.fx.spawn('twinkle',g.x+(feet?-.81:.62),feet?.35:1.946,5,.648);
    if(feet)g.fx.spawn('twinkle',g.x+.81,.35,5,.648);
    g.begin(feet?'toes':'proud',{quiet:true});g.animator.jiggle(.59);
  }
  sync(){
    const {ui}=this,m=ui.m;
    const key=portraitKey(m);
    if(key===this.key)return;
    const initial=!this.key;this.key=key;
    this.last=null;this.pendingRefresh=document.hidden;
    document.querySelector('#fab img').src=padArt(m);
    if(!initial&&ui.tray==='outfit')this.mark();
    clearTimeout(this.timer);
    // Keep the full-size renderer free while trying combinations. A saved
    // launcher portrait is already available on a normal return visit.
    if(key===portraitKey(originalLook)){
      ui.install?.portrait(null,key,null);
      if(!initial&&ui.page==='profile')this.refreshIcon(true);
      if(!ui.install)document.querySelector('link[rel=icon]').href=this.defaultIcon;
    }else if(initial&&ui.install){
      ui.install.restorePortrait(key).then(ok=>{
        if(!ok&&this.key===key)this.timer=setTimeout(()=>this.refreshIcon(),300);
      });
    }else if(ui.tray!=='outfit'&&!document.hidden)this.timer=setTimeout(()=>this.refreshIcon(),340);
  }
  refreshIcon(forProfile=false){
    clearTimeout(this.timer);
    const {ui}=this,m=ui.m;
    if(this.last===this.key&&this.art)return;
    if(!ui.scene.bg||document.body.classList.contains('lost'))return;
    const original=this.key===portraitKey(originalLook);
    if(original&&!forProfile)return;
    const image=portraits(ui.scene,[m],512)[0];
    this.art=iconCanvas(image,512);
    this.small=iconCanvas(image,192).toDataURL('image/png');
    document.querySelector('link[rel=icon]').href=this.small;
    this.last=this.key;
    if(!original)ui.install?.portrait(image,this.key,this.small,iconCanvas,m.season);
    const link=document.querySelector('a.portrait');
    if(link){
      link.href=this.art.toDataURL('image/png');link.querySelector('img').src=this.small;
    }
    ui.scene.quality.reset();
  }
}
