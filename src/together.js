import {tr} from './lang.js';
import {toyData} from './effects.js';
import {GardenLink,makeCode,readCode} from './link.js';
import {CodeScanner,showQR} from './pairing.js';
import {GardenMedia} from './garden-media.js';
import {StarRelay} from './relay-view.js';

const $=s=>document.querySelector(s);
const art=name=>'<img alt="" src="'+toyData[name]+'">';
const button=(key,text,kind='primary',icon='')=>
  '<button class="'+kind+'" data-pair="'+key+'">'+icon+tr(text)+'</button>';
const pairArt=()=>'<div class="pairArt">'+art('pose-wave')+art('heart')+art('pose-cheer')+'</div>';
const privacy=()=>'<p class="fine">'+tr('Only your Crests and game sounds are shared. Your microphone stays off.')+'</p>';
const status={
  missing:'That code isn’t active. Ask for a new one.',
  failed:'The connection was lost. Try joining again.',
  offline:'This phone is offline. Reconnect and try again.',
  signal:'Couldn’t reach the pairing service. Try again in a moment.',
  route:'No route between the phones. Try the same Wi-Fi or a hotspot, then tap Join.',
  media:'The gardens couldn’t start. Open Together on both phones and try a fresh code.',
  ended:'Call ended.',
  declined:'Your friend declined.',
  expired:'The code expired. Try a new one.',
  scan:'Camera unavailable. Enter the code instead.'
};
export class Together{
  constructor(ui,icon){
    this.ui=ui;this.icon=icon;
    this.card=$('#visitor');this.video=this.card.querySelector('video');
    this.invite=$('#relayInvite');
    this.card.querySelector('[data-pair=end]').innerHTML=$('#hangUp').innerHTML;
    this.dragCard();
    window.addEventListener('hashchange',()=>this.fromURL());
    window.addEventListener('resize',()=>this.resetCard());
  }
  refresh(){
    $('#together b').textContent=tr('Together');
    $('#together').title=tr('Together');
    $('#visitor [data-pair=invite] b').textContent=tr('Star Relay');
    $('#visitor [data-pair=invite]').setAttribute('aria-label',tr('Star Relay'));
    for(const [selector,text] of [['#visitorPicture',this.expanded?'Shrink garden':'Enlarge garden'],
      ['#visitor [data-pair=end]','Hang up']]){
      const b=$(selector);b.title=tr(text);b.setAttribute('aria-label',b.title);
    }
  }
  fromURL(){
    const hash=location.hash;
    if(!hash.startsWith('#together='))return;
    const code=readCode(hash.slice('#together='.length));
    try{history.replaceState(null,'',location.pathname+location.search)}catch{}
    if(!code||this.link||this.ui.open)return;
    this.open(code);
  }
  open(code=''){
    if(this.live)return;
    this.ui.navigate('together','Together');
    this.menu('',code);
  }
  menu(note='',code=''){
    this.stopScan();
    const ui=this.ui;
    ui.content.innerHTML='<div class="pairPanel">'+pairArt()+
      (note?'<p role="status" class="pairError">'+tr(status[note])+'</p>':'')+
      '<p>'+tr('See your friend’s Crest live and play Star Relay together.')+'</p>'+
      '<div class="pairButtons">'+button('host','Show code','primary',this.icon('together'))+
      button('scan','Scan QR','tiny',this.icon('scan'))+'</div>'+
      '<form id="pairJoin"><label for="pairCode">'+tr('Or enter their code')+'</label>'+
      '<div class="form-row"><input id="pairCode" type="text" dir="ltr" spellcheck="false" autocomplete="off" '+
      'autocapitalize="characters" inputmode="text" enterkeyhint="go" maxlength="64" placeholder="ABCD 2345">'+
      '<button class="primary" type="submit" disabled>'+tr('Join')+'</button></div></form>'+privacy()+'</div>';
    const input=$('#pairCode'),form=$('#pairJoin');
    const changed=()=>{form.querySelector('button').disabled=!readCode(input.value)};
    input.value=code;changed();
    input.oninput=changed;
    form.onsubmit=e=>{
      e.preventDefault();
      const value=readCode(input.value);
      if(value)this.start(value);
    };
  }
  start(code=''){
    if(this.link)return;
    this.stopScan();
    if(!navigator.onLine){this.menu('offline',code);return}
    const link=this.link=new GardenLink(
      (state,detail)=>{if(this.link===link)this.state(state,detail)},
      msg=>{if(this.link===link)this.message(msg)},
      ()=>{this.media=new GardenMedia(this.ui.scene,this.ui.audio,this.video);return this.media.outgoing()});
    link.start(code);
  }
  state(state,detail){
    const link=this.link,ui=this.ui;
    if(state==='closed'){
      this.link=null;
      if(this.live)this.hangup();
      else if(ui.page==='together'&&detail!=='cancel')this.menu(detail,link.host?'':link.code);
      this.media?.close();this.media=null;
      return;
    }
    if(state==='live'){
      try{this.media.connect(detail)}catch{link.end('failed');return}
      this.live=true;
      this.card.hidden=false;this.resetCard();
      document.body.classList.add('together');
      ui.close(false);ui.tuck();
      if(!ui.game.busy&&!ui.game.performing&&!ui.game.asleep)ui.game.begin('wave',{auto:true});
      ui.audio.dial(true);ui.announce(tr('Together'));
      this.heard=performance.now();
      this.beat=setInterval(()=>{
        if(performance.now()-this.heard>18000)link.end('failed');
        else link.send({event:'heartbeat'});
      },4000);
      return;
    }
    let html='';
    if(state==='code'){
      html='<p role="status">'+tr(detail==='retry'?'Still here! Tap Join again on the other phone.':'Scan this with the other phone or enter the code in Together.')+'</p>'+
        '<canvas id="pairQR" aria-hidden="true"></canvas>'+
        '<strong id="pairNumber" dir="ltr">'+link.code.slice(0,4)+' '+link.code.slice(4)+'</strong>'+
        '<p class="fine">'+tr('Only share this code with a friend.')+' <b id="pairTime"></b></p>';
    }else if(state==='waiting'||state==='knock'){
      const host=state==='knock';
      html=pairArt()+'<h3>'+tr(host?'A friend is here!':'Waiting for your friend…')+'</h3>';
      if(link.secret)html+='<strong id="pairCheck" dir="ltr">'+link.secret.slice(0,4)+'</strong>'+
        '<p>'+tr('Check that these four characters match on both phones.')+'</p>';
      if(host){
        html+='<div class="pairButtons">'+button('decline','Decline','tiny')+button('accept','Let them in')+'</div>';
        ui.audio.dial(false);ui.game.buzz();
      }
      html+=privacy();
    }else{
      const step=state==='opening'?'Opening a connection…':detail==='relay'?'Trying an encrypted relay…':
        state==='sharing'?'Connecting the gardens…':'Connecting the phones…';
      html=pairArt()+'<p class="pairWait" role="status">'+tr(step)+'</p>'+
        '<p class="fine">'+tr('Keep both games open.')+
        (detail==='relay'?'<br>'+tr('Metered can see network addresses, but can’t read the encrypted call.'):'')+'</p>';
    }
    ui.content.innerHTML='<div class="pairPanel">'+html+'</div>';
    ui.dialog.scrollTop=0;
    if(state==='code'){
      this.countdown=null;
      showQR($('#pairQR'),link.code).catch(()=>link.end('failed'));
    }
  }
  scan(){
    const scanner=this.scanner=new CodeScanner();
    this.ui.content.innerHTML='<div class="pairPanel"><p>'+tr('Centre the QR code in the square.')+'</p>'+
      '<video id="pairReader" playsinline muted></video>'+button('back','Enter code','tiny')+'</div>';
    scanner.start($('#pairReader'),code=>{
      if(this.scanner!==scanner)return;
      if(code)this.start(code);
      else this.menu('scan');
    });
  }
  stopScan(){this.scanner?.close();this.scanner=null}
  closed(){
    this.stopScan();
    if(!this.live)this.link?.end('cancel');
  }
  suspend(leaving=false){
    if(this.scanner)this.menu();
    // Let the host switch apps to pass on a short code. Before approval
    // there is no stream. Leaving the page always revokes the invitation.
    if(!leaving&&this.link?.host&&['code','joining','knock'].includes(this.link.state))return;
    this.link?.end('ended');
  }
  hangup(){
    this.live=false;clearInterval(this.beat);
    this.leave();this.clearInvite();
    this.card.hidden=true;this.expand(false);
    document.body.classList.remove('together');
    this.ui.audio.hangUp();
    if(this.ui.game.name==='idle')this.ui.game.begin('wave',{auto:true,goodbye:true});
    this.ui.hint(tr('Call ended.'),'heart');
  }
  frame(t){
    if(this.link?.state==='code'){
      const left=Math.max(0,Math.ceil((this.link.expires-Date.now())/1000));
      if(left!==this.countdown){
        this.countdown=left;
        const label=$('#pairTime');
        if(label)label.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
      }
    }
    if(!this.media)return;
    this.media.frame(t);
    this.match?.frame(t);
  }
  dragCard(){
    const button=$('#visitorPicture');
    let drag;
    button.onpointerdown=e=>{
      if(this.expanded)return;
      const rect=this.card.getBoundingClientRect();
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,rect};
      button.setPointerCapture(e.pointerId);
      this.moved=false;
    };
    button.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const {x,y,rect}=drag,dx=e.clientX-x,dy=e.clientY-y;
      if(!this.moved&&Math.hypot(dx,dy)<8)return;
      this.moved=true;
      this.card.style.left=Math.max(4,Math.min(innerWidth-rect.width-4,rect.left+dx))+'px';
      this.card.style.top=Math.max(4,Math.min(innerHeight-rect.height-4,rect.top+dy))+'px';
    };
    button.onlostpointercapture=()=>{drag=null};
  }
  resetCard(){this.card.style.left=this.card.style.top=''}
  expand(yes){
    this.expanded=yes;
    this.resetCard();
    this.card.classList.toggle('expanded',yes);
    this.refresh();
  }
  click(action){
    this.ui.audio.pop(.97,.062,.088);
    if(action==='host')this.start();
    if(action==='scan')this.scan();
    if(action==='back')this.menu();
    if(action==='accept')this.link?.allow();
    if(action==='decline')this.link?.end('declined');
    if(!this.live)return;
    if(action==='end')this.link.end();
    if(action==='size'){
      if(!this.moved)this.expand(!this.expanded);
      this.moved=false;
    }
    if(action==='invite'||action==='again')this.offer();
    if(action==='yes')this.answer(true);
    if(action==='no')this.answer(false);
    if(action==='leave'){this.link.send({event:'leave',id:this.id});this.leave();this.cancelOffer()}
  }
  back(){
    if(this.offerId){this.answer(false);return true}
    if(this.match){this.click('leave');return true}
    if(this.expanded){this.expand(false);return true}
    return false;
  }
  clearInvite(){
    this.offerId=null;this.invite.hidden=true;clearTimeout(this.offerTimer);
    this.invite.replaceChildren();
  }
  cancelOffer(){
    if(this.offerId)this.answer(false);
  }
  offer(){
    if(this.offerId)return;
    this.expand(false);
    this.showOffer(makeCode(),true);
    this.link.send({event:'invite',id:this.offerId});
  }
  showOffer(id,ours){
    this.offerId=id;this.ours=ours;
    this.invite.innerHTML='<div>'+art('star')+'<b>'+tr(ours?'Waiting for your friend…':'Play Star Relay?')+'</b></div>'+
      '<p>'+tr('Take turns throwing a star through rings and catching it. Make 12 catches together!')+'</p>'+
      '<div>'+button('no',ours?'Cancel':'Later','tiny')+(ours?'':button('yes','Play'))+'</div>';
    this.invite.hidden=false;
    if(!ours){this.ui.audio.dial(false);this.ui.game.buzz()}
    this.offerTimer=setTimeout(()=>this.answer(false),45000);
  }
  answer(yes){
    if(!this.offerId)return;
    const id=this.offerId;
    this.link.send({event:yes?'yes':'no',id});
    this.clearInvite();
    if(yes)this.play(id,1);
  }
  message(msg){
    this.heard=performance.now();
    const {id,event}=msg;
    if(typeof id!=='string'||id.length!==8||readCode(id)!==id)return;
    if(event==='invite'){
      if(this.ui.page==='selfie'||this.match&&!this.match.round.done||this.offerId&&(!this.ours||this.link.host)){
        this.link.send({event:'no',id});return;
      }
      this.clearInvite();
      this.showOffer(id,false);
    }else if(event==='yes'&&id===this.offerId&&this.ours){
      this.clearInvite();this.play(id,0);
    }else if(event==='no'&&id===this.offerId){
      if(this.ours)this.ui.hint(tr('Your friend declined.'),'heart');
      this.clearInvite();
    }else if(id===this.id&&this.match){
      if(event==='leave'){this.leave();this.cancelOffer()}
      if(event==='relay')this.match.receive(msg);
    }
  }
  play(id,player){
    this.leave();
    const ui=this.ui;
    this.id=id;
    if(ui.open)ui.close(false);
    ui.cancelGestures();
    ui.game.act('idle');ui.game.x=0;ui.game.returnX=0;ui.game.vx=0;
    ui.tuck();this.expand(false);
    this.match=new StarRelay(ui,this.media,player,msg=>this.link?.send({event:'relay',id,...msg}));
  }
  leave(){
    if(!this.match)return;
    this.match.close();
    this.match=null;this.id=null;
    this.ui.game.attend();this.ui.resize();
  }
}
