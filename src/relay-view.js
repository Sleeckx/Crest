import {Relay,gates,position,powers,goal} from './relay.js';
import {tr} from './lang.js';
import {toyData,sticker,sparkle} from './effects.js';
import {PI,TAU,sin,cos,min,max,clamp,mix,seeded} from './math.js';

const $=q=>document.querySelector(q);
const picture=name=>'<img alt="" src="'+toyData[name]+'">';
const upgrades={
  basket:['trampoline','Wide basket','Catch farther from the centre.'],
  breeze:['nap','Quiet skies','Slow the rings, star and wind.'],
  shine:['star','Stardust','Earn 50% more points.']
};
const hues={
  star:['#83eaff','#4bc4ff','#3469af'],
  heart:['#a4ffcd','#53ecce','#218787'],
  gold:['#fff4a8','#ffca55','#d9754d']
};
function circle(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill();
}
function line(c,x,y,x2,y2,stroke,w){
  c.lineWidth=w;c.strokeStyle=stroke;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
}
function streak(c,x,y,x2,y2,stroke,width){
  c.lineCap='round';line(c,x,y,x2,y2,stroke,width);
}
function night(w,h,stage){
  const sheet=document.createElement('canvas'),s=Math.min(devicePixelRatio,1.55);
  sheet.width=Math.ceil(w*s);sheet.height=Math.ceil(h*s);
  const c=sheet.getContext('2d');c.scale(s,s);
  const hues=[['#393473','#7260bc','#d889cd'],['#25396e','#427ab4','#66c2c7'],['#4d2879','#9954ac','#f295aa']][stage];
  const sky=c.createLinearGradient(0,0,w*.13,h);
  hues.forEach((v,i)=>sky.addColorStop(i*.5,v));
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  const rnd=seeded(275+stage);
  for(let i=0;i<94;i++){
    const x=rnd()*w,y=rnd()*h,r=1.5*rnd()+.42;
    if(i%9)circle(c,x,y,r,'#ffefe579');
    else sparkle(c,x,y,r*3.5,'#fffada',.67);
  }
  for(const [x,y,size] of [[-.03,.29,.26],[.97,.18,.164],[1.04,.79,.22],[.06,.94,.33]]){
    const r=size*min(w,h);
    c.save();c.translate(x*w,y*h);c.scale(r,r);
    c.beginPath();c.moveTo(-1.48,0);c.bezierCurveTo(-1.29,-.47,-.74,-.54,-.54,-.421);
    c.bezierCurveTo(-.3,-1.19,.47,-1.01,.67,-.39);c.bezierCurveTo(1.09,-.46,1.54,-.16,1.42,.09);
    c.bezierCurveTo(.83,.23,-1.18,.19,-1.48,0);c.fillStyle='#ffecfd22';c.fill();c.restore();
  }
  return sheet;
}
function drawStar(c,x,y,r,time,smile){
  c.save();c.translate(x,y);
  const glow=c.createRadialGradient(0,0,r*.31,0,0,r*2.35);
  glow.addColorStop(0,'#fff8919e');glow.addColorStop(1,'#ffcd6400');
  circle(c,0,0,r*2.35,glow);
  c.rotate(sin(time*4.5)*.136);c.scale(r,r);
  c.lineJoin='round';c.lineWidth=.168;c.strokeStyle='#fffbde';
  c.beginPath();
  for(let i=0;i<10;i++){
    const a=PI*.2*i-PI/2,d=i%2?.62:1;
    c.lineTo(cos(a)*d,sin(a)*d);
  }
  c.closePath();
  const gold=c.createLinearGradient(0,-1,.12,.87);
  gold.addColorStop(0,'#fffba8');gold.addColorStop(.51,'#ffd85b');gold.addColorStop(1,'#ff9861');
  c.stroke();c.fillStyle=gold;c.fill();
  for(const j of [-1,1]){
    circle(c,j*.345,.151,.093,'#f9936e');
    circle(c,j*.207,-.038,.081,'#68395c');
    circle(c,j*.207-.023,-.067,.029,'#fff');
  }
  c.beginPath();c.arc(0,.039,.132,.14*PI,.86*PI);c.strokeStyle='#763751';c.lineWidth=.055;c.stroke();
  if(smile){c.fillStyle='#ac4f65';c.fill()}
  c.restore();
}
function portrait(c,source,x,y,r,tint,angle){
  const w=source.videoWidth||source.width,h=source.videoHeight||source.height;
  c.save();c.translate(x,y);c.rotate(angle);
  circle(c,0,3,r+4,'#35245650');circle(c,0,0,r+4,tint);circle(c,0,0,r+1,'#fff7dd');
  if(w&&h&&(!source.tagName||source.tagName!=='VIDEO'||source.readyState>=2)){
    c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
    const d=min(w,h)*.881;
    c.drawImage(source,(w-d)/2,(h-d)*.561,d,d,-r,-r,r*2,r*2);
  }
  c.restore();
}
function basket(c,x,y,w,active){
  c.save();c.translate(x,y);c.lineCap='round';
  c.beginPath();c.moveTo(-w,0);
  c.quadraticCurveTo(-.78*w,25,0,25);c.quadraticCurveTo(.78*w,25,w,0);
  c.closePath();c.fillStyle=active?'#51eac5':'#e994c0';c.fill();
  c.strokeStyle=active?'#d7fff1':'#ffe6f4';c.lineWidth=3;c.stroke();
  for(let i=-1;i<=1;i++)line(c,i*w*.406-3,8,i*w*.406+2,15,'#ffffff8e',3.3);
  streak(c,-w,1,w,1,'#fffcea',6);
  circle(c,0,2,6,'#fffcea');circle(c,0,2,3.8,'#feb745');
  c.restore();
}

export class StarRelay{
  constructor(ui,media,player,send){
    this.ui=ui;this.media=media;this.g=ui.game;
    this.art=ui.scene.art;
    this.round=new Relay(player,send);this.root=$('#relay');
    this.root.innerHTML='<header><div class="relayScore">'+picture('star')+'<b></b></div>'+
      '<div class="relayProgress"><b></b><small></small></div><div class="relayHearts">'+picture('heart').repeat(3)+'</div>'+
      '<button data-pair="leave" aria-label="'+tr('Finish')+'">'+ui.together.icon('close')+'</button></header>'+
      '<canvas tabindex="0" role="application"></canvas><div class="relayHelp" role="status"><b></b><small></small></div>'+
      '<div class="relaySheet" hidden></div>';
    this.sheet=this.root.querySelector('.relaySheet');
    this.canvas=this.root.querySelector('canvas');this.c=this.canvas.getContext('2d',{alpha:false});
    this.root.setAttribute('aria-label',tr('Star Relay'));
    this.root.hidden=false;
    document.body.classList.add('relayGame');
    for(const n of this.root.parentNode.children)if(n!==this.root&&n.id!=='relayInvite')n.inert=true;
    this.canvas.onpointerdown=e=>{
      if(e.button!==0||this.drag!==undefined||!this.round.playing||performance.now()<this.round.hold)return;
      const rect=this.canvas.getBoundingClientRect();
      if(this.myPet&&Math.hypot(e.clientX-rect.x-this.myPet.x,e.clientY-rect.y-this.myPet.y)<this.myPet.r){
        this.g.begin('tickle',{auto:true,side:this.round.throwing?1:-1});return;
      }
      this.drag=e.pointerId;
      this.swipeTurn=this.round.turn;
      this.canvas.setPointerCapture(e.pointerId);
      this.move(e);
    };
    this.canvas.onpointermove=e=>this.move(e);
    this.canvas.onpointerup=e=>{
      if(e.pointerId!==this.drag)return;
      if(this.round.turn===this.swipeTurn){
        this.move(e);
        this.round.launch(performance.now());
      }
      this.drag=undefined;
    };
    this.canvas.onlostpointercapture=()=>{this.drag=undefined};
    this.root.onclick=e=>{
      const power=e.target.closest('[data-skill]')?.dataset.skill;
      if(power)this.round.pick(power);
    };
    this.canvas.focus({preventScroll:true});
    this.g.begin('wave',{auto:true});
  }
  close(){
    this.root.hidden=true;this.root.replaceChildren();this.root.onclick=null;
    document.body.classList.remove('relayGame');
    for(const n of this.root.parentNode.children)n.inert=false;
    this.ui.controls(false);
  }
  key(e){
    const r=this.round;
    if(!r.playing||document.activeElement!==this.canvas)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      r.move((r.throwing?r.aim:r.net)+(e.key==='ArrowLeft'?-.035:.035),performance.now());
    }else if(e.key===' '||e.key==='Enter')r.launch(performance.now());
    else return;
    e.preventDefault();
  }
  move(e){
    if(e.pointerId!==this.drag||this.round.turn!==this.swipeTurn)return;
    const rect=this.canvas.getBoundingClientRect();
    this.round.move((e.clientX-rect.x)/rect.width,performance.now());
  }
  receive(msg){this.round.receive(msg,performance.now())}
  update(now){
    const r=this.round,g=this.g,a=this.ui.audio;
    if(r.shot&&this.firing!==r.shot){
      this.firing=r.shot;
      g.begin(r.throwing?'jump':'beg',{auto:true,side:r.aim<.5?-1:1});
      if(r.throwing)a.pop(1.44,.116,.16);
    }
    if(r.result&&this.result!==r.result){
      this.result=r.result;
      this.drag=undefined;
      const {ok,perfect}=this.result;
      g.begin(ok?perfect?'cheer':'proud':'boop',{side:r.start<.5?-1:1,auto:true});
      g.buzz(ok?2:1);
      if(r.throwing){
        if(ok){a.sparkle(perfect?1:.66);g.fx.spawn('paper',g.x,1.7,14)}
        else a.pop(.621,.086,.2,true);
      }
    }
    const waiting=now<r.hold;
    const key=[r.turn,waiting,r.choosing,!!r.shot,tr('Together')].join(':');
    if(this.lastKey===key)return;
    this.lastKey=key;
    $('.relayScore b').textContent=r.score;
    const stageNames=['Twilight','Sea breeze','Aurora'];
    $('.relayProgress b').textContent=tr(stageNames[r.stage]);
    $('.relayProgress small').textContent=r.catches+' / '+goal;
    $('#relay header').style.setProperty('--progress',r.catches/goal*100+'%');
    const hearts=$('.relayHearts');
    hearts.setAttribute('aria-label',tr('{0} hearts',r.energy));
    [...hearts.children].forEach((v,i)=>v.style.opacity=i<r.energy?'1':'.24');
    let text=tr(r.throwing?r.shot?'Over to you!':'Aim at a ring, then let go':'Slide to catch the star');
    let detail=tr(r.stage?'Mint restores a heart · Gold doubles points':'Drag anywhere to move');
    if(waiting&&r.result){
      const {ok,perfect,points,route}=r.result;
      text=ok?tr(perfect?'Perfect catch!':'Nice catch!')+'  +'+points:tr(route?'So close!':'Aim through a ring!');
      detail=ok&&r.streak>1?tr('{0} in a row!',r.streak):'';
    }
    $('.relayHelp b').textContent=text;$('.relayHelp small').textContent=detail;
    this.canvas.setAttribute('aria-label',text+'. '+detail);
    this.sheet.hidden=waiting||r.playing;
    if(this.sheet.hidden){
      if(!waiting&&document.activeElement===document.body)this.canvas.focus({preventScroll:true});
      return;
    }
    if(r.done){
      const won=r.catches===goal;
      let best=r.score;
      try{
        best=max(Number(localStorage.getItem('crest.starRelay'))||0,r.score);
        localStorage.setItem('crest.starRelay',String(best));
      }catch{}
      this.sheet.innerHTML='<div>'+picture(won?'pose-cheer':'pose-beg')+'<h2>'+tr(won?'You lit up the sky!':'One more flight?')+'</h2>'+
        '<p>'+tr('{0} catches · {1} points',r.catches,r.score)+'</p><p>'+tr('Best score on this phone · {0}',best)+'</p>'+
        '<div class="pairButtons"><button data-pair="leave" class="tiny">'+tr('Finish')+'</button>'+
        '<button data-pair="again" class="primary">'+tr('Again')+'</button></div></div>';
      this.sheet.querySelector('[data-pair=again]').focus({preventScroll:true});
    }else{
      const choosing=r.choosing===r.me;
      this.sheet.innerHTML='<div><h2>'+tr(stageNames[r.stage])+'</h2><p>'+
        tr(choosing?'Choose a gift for both Crests':'Your friend is choosing a gift…')+'</p>'+
        powers.filter(name=>!r.used.includes(name)).map(name=>{
          const [image,title,text]=upgrades[name];
          return '<button class="relayGift" data-skill="'+name+'" '+(choosing?'':'disabled')+'>'+
            picture(image)+'<span><b>'+tr(title)+'</b><small>'+tr(text)+'</small></span></button>';
        }).join('')+'<button class="leaveGift" data-pair="leave">'+tr('Finish')+'</button></div>';
      if(choosing)this.sheet.querySelector('button').focus({preventScroll:true});
    }
  }
  frame(now){
    const r=this.round;
    r.tick(now);this.update(now);
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h||!this.sheet.hidden)return;
    if(w!==this.w||h!==this.h||this.stage!==r.stage){
      this.w=w;this.h=h;this.stage=r.stage;
      const dpr=min(devicePixelRatio,this.ui.scene.quality.level>=3?1:1.75);
      this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr);
      this.c.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
      this.sky=night(w,h,r.stage);
    }
    this.draw(now);
  }
  draw(now){
    const r=this.round,c=this.c,w=this.w,h=this.h,t=this.g.calm?0:now*.001;
    const holding=now<r.hold;
    const shot=holding?r.result.shot:r.preview;
    const fromBottom=holding?!r.throwing:r.throwing;
    const p=holding?1:r.progress(now);
    const R=min(h*.081,w*.118,52),pad=R+8;
    const top=pad+R+11,bottom=h-top,mid=h*.5;
    const yFor=f=>fromBottom?mix(bottom,top,f):mix(top,bottom,f);
    const launch=shot.start*w,net=(holding?r.result.net:r.net)*w;
    const userX=fromBottom?launch:net,otherX=fromBottom?net:launch;
    const safe=x=>clamp(x,R+6,w-R-6);
    this.myPet={x:safe(userX),y:h-pad,r:R};
    c.drawImage(this.sky,0,0,w,h);
    c.lineCap='round';
    portrait(c,this.media.video,safe(otherX),pad,R,'#ffc2e4',sin(t*3)*.07);
    portrait(c,this.media.canvas,safe(userX),h-pad,R,'#a4ffde',cos(t*3)*.07);
    c.save();c.translate(net,yFor(1));c.scale(1,fromBottom?-1:1);
    basket(c,0,0,r.radius*w,!holding||r.result.ok);c.restore();
    const bead=min(22,w*.053,h*.073);
    if(!holding&&!r.shot){
      for(let i=1;i<=32;i++){
        const f=i/32;
        circle(c,position(shot,f)*w,yFor(f),i===32?6.6:i%2?1.7:2.5,
          shot.gate?'#fffbd49e':'#ffb5d590');
      }
    }
    if(shot.wind){
      const dir=shot.wind<0?-1:1;
      const y=mid-h*.135,x=w*.5;
      for(let i=0;i<3;i++){
        const k=x+dir*((t*25+i*18)%54-27);
        streak(c,k-5*dir,y-5,k+dir,y,'#ffffffa6',3);
        streak(c,k-5*dir,y+5,k+dir,y,'#ffffffa6',3);
      }
    }
    const phase=r.shot||holding?shot.phase:r.phase;
    for(const gate of gates({turn:holding?r.turn-1:r.turn,stage:holding?Math.floor((r.catches-(r.result.ok?1:0))/4):r.stage,
      catches:holding?r.catches-(r.result.ok?1:0):r.catches},phase)){
      const [light,main,edge]=hues[gate.type];
      const x=gate.x*w,rad=gate.r*w,ry=min(rad*.436,h*.059);
      const lit=shot.gate?.type===gate.type;
      c.beginPath();c.ellipse(x,mid,rad,ry,0,0,TAU);
      c.fillStyle=lit?main+'69':'#2e235630';c.fill();
      c.strokeStyle=edge;c.lineWidth=lit?10:7;c.stroke();
      c.strokeStyle=main;c.lineWidth=lit?7:4;c.stroke();
      c.strokeStyle=light;c.lineWidth=2;c.stroke();
      if(lit){
        sparkle(c,x-rad,mid-3,7+2*sin(t*4),'#fff7df',.98);
        sparkle(c,x+rad,mid-1,5+2*cos(t*4),'#fff7df',.98);
      }
      if(gate.type!=='star')sticker(c,this.art[gate.type==='heart'?'heart':'star'],x,mid,min(ry*2.27,29),sin(t*2)*.12);
    }
    const starX=position(shot,p)*w,starY=yFor(p);
    if(!holding){
      if(r.shot)for(let i=10;i>0;i--){
        const v=max(0,p-i*.012);
        circle(c,position(shot,v)*w,yFor(v),bead*(.62-i*.049),'#fff9b76b');
      }
      drawStar(c,starX,starY,bead,t,!!r.shot);
    }else{
      const q=1-(r.hold-now)/1100;
      if(r.result.ok)drawStar(c,starX,starY,bead*(1-q*.88),t,true);
      if(!this.g.calm)for(let i=0;i<17;i++){
        const d=(.5+q*4)*(i%3+3)*5,a=i*TAU/17;
        sparkle(c,starX+cos(a)*d,starY+sin(a)*d,8*(1-q),r.result.ok?'#fff9be':'#ffbcd4',1-q);
      }
    }
  }
}
