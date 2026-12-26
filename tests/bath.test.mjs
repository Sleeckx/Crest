import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Stage} from '../src/layout.js';
import {favourite,milestones,normalize} from '../src/memory.js';
import {coatFrame,hairstyles} from '../src/bath.js';
import {hairFrame,rimY,rimScale} from '../src/foam.js';
import {solveRig,projectPoint,footClearance} from '../src/rig.js';

function bath(hz=60,calm=false){
  const events=[];
  const log=(key,...args)=>events.push([key,...args]);
  const s=new Stage(320,568);
  const a=new Proxy({songTime:()=>null,mouth:()=>null},{get:(t,k)=>t[k]??((...args)=>{log(k,...args)})});
  const g=new Game(s,normalize({hat:'bow',calm}),a,{step(){},spawn:(...args)=>log('spawn',...args)},{
    mode:name=>s.fit(320,568,66,133,name),bathTool:key=>log('tool',key),hint:(...args)=>log('hint',...args)
  });
  const step=n=>{for(let i=0;i<Math.round(n*hz);i++)g.step(1/hz)};
  g.startGame('bath');step(.39);
  const b=g.play.extra;
  const tap=(x,y)=>{g.down(x,y);g.up(x,y)};
  const tool=(name,id=1)=>assert.equal(g.bathTool(name,0,-1.23,id),true);
  const stroke=()=>{
    tool('wash');
    for(const x of [-.57,.14,.56,-.39]){g.drag(x,1.56,1);step(.061)}
    g.up(-.39,1.56,false,1);
  };
  return {g,s,b,events,step,tool,tap,stroke};
}

test('buttons and keyboard only toggle a tool, including while the tub is clean',()=>{
  const {g,b,step,tap,tool,events}=bath();
  assert.equal(b.tool,null);
  for(const name of ['wash','style','rinse']){
    tool(name);step(.63);
    assert.equal(b.tool,name);assert.equal(b.held,null);assert.equal(b.shower,false);
    g.up(0,-1.23,false,1);step(.87);
    assert.equal(b.tool,name);
    tool(name);g.up(0,-1.23,false,1);
    assert.equal(b.tool,null);assert.equal(g.driver,null);
    b.choose(name);assert.equal(b.tool,name);
    b.choose(name);assert.equal(b.tool,null);
  }
  assert.equal(b.foam,0);assert.equal(b.lastStyle,-3);
  assert.ok(!events.some(([k])=>k==='puff'));
  b.choose('style');tap(0,1.81);step(2);
  assert.equal(b.foam,0);assert.equal(b.lastStyle,-3);
  b.choose('wash');tool('rinse');g.up(0,0,true,1);assert.equal(b.tool,'wash');
  b.choose('wash');g.down(-.45,1.53);g.drag(.49,1.57);g.up(.49,1.57);
  assert.equal(b.foam,0);
  assert.equal(g.score,0);
});

test('a bath touch owns the whole stroke without starting a pat, pinch, foot tickle or gaze follow',()=>{
  for(const [x,y,tool] of [[-.5,.2],[1.08,.226],[-1.11,.53],[.08,1.3,'wash'],
      [.738,2.32,'wash'],[.122,2.489,'wash'],[0,1.54,'style'],[.36,1.26,'rinse']]){
    const {g,b,step,events}=bath();
    if(tool)b.choose(tool);
    const before=g.pointer;
    g.down(x,y,34);assert.equal(g.driver,34,[x,y,tool].join());
    assert.equal(g.pointer,before);
    for(const n of [1,-1,1,-1]){
      g.drag(n*.326,.827,34);step(.09);
      assert.equal(g.response,null);assert.equal(g.pointer,before);
    }
    g.up(.3,.751,false,34);
    assert.equal(g.driver,null);assert.equal(g.memory.cuddles,0);
    assert.ok(!events.some(([k,v])=>k==='caress'&&v||k==='pet'));
    assert.equal(b.held,null);assert.ok(!b.shower);
  }
});

test('the porcelain, empty space and the edges of the toolbar never splash or tickle hidden feet',()=>{
  for(const [x,y] of [[0,-.35],[-1.16,-.23],[1.52,.07],[0,-1.23],[-.81,-2.16],[.27,-.8]]){
    const {g,b,step,events}=bath();
    assert.equal(g.down(x,y,4),false);
    g.drag(.34,1.16,4);step(.45);g.up(.34,1.16,false,4);
    assert.ok(!b.splash&&!g.response&&!b.held&&!b.drops.length);
    assert.equal(g.driver,null);assert.equal(g.pointer,null);
    assert.equal(g.play.userPlays,0);
    assert.ok(!events.some(([k])=>k==='say'||k==='caress'));
  }
  const {g,b,tap}=bath();
  assert.equal(g.foot(.85,.25),0);
  assert.equal(g.hit(.85,.25),false);
  b.bubbles.length=0;
  tap(0,.134);assert.ok(b.splash>0);
  tap(.79,.49);assert.ok(b.popAt>0&&!g.response); // A bubble on the crest of the wave.
  tap(.58,.55);assert.ok(g.response&&!g.response.pad);
});

test('a second finger cannot touch through bath objects while a tool is active',()=>{
  for(const tool of ['wash','style','rinse']){
    const {g,b,step,events}=bath();
    b.choose(tool);g.down(.34,1.31,7);step(.19);
    const target=[b.x,b.y],p=g.pointer;
    const points=[[.34,1.31],[.92,.166],[0,.103],[b.duck.x,b.duck.y],[0,-.06]];
    if(tool==='rinse')points.push([.29,1.65],[.42,2.04],[b.showerX+.36,b.showerY+.25]);
    for(const [x,y] of points){
      assert.equal(g.down(x,y,8),false,tool+' '+[x,y]);
      g.drag(-.48,.8,8);step(.31);g.up(-.48,.8,false,8);
      assert.equal(g.driver,7);assert.equal(b.held,tool);
      assert.deepEqual([b.x,b.y],target);assert.equal(g.pointer,p);
      assert.equal(g.response,null);assert.equal(g.memory.cuddles,0);
    }
    assert.ok(!events.some(([k])=>k==='caress'||k==='pet'));
    g.down(-.32,.81,12);
    for(const x of [.05,-.27,.12,-.29]){g.drag(x,.81,12);step(.055)}
    assert.ok(g.response?.ticklish);assert.equal(g.driver,7);
    g.up(.34,1.31,false,7);assert.equal(g.driver,null);
    assert.ok(g.responding);assert.ok(!b.held&&!b.shower);
    g.up(-.29,.81,false,12);assert.equal(g.memory.cuddles,1);
  }
});

test('the duck’s bill, a floating bubble and leftover suds shield the underlying fur during a wash',()=>{
  const {g,b,step}=bath();
  b.duck.x=-.52;b.duck.y=.62;b.duck.facing=-1;
  b.choose('wash');g.down(-.44,1.56,1);
  b.bubbles.length=0;
  b.blob(.61,1.72);
  Object.assign(b.bubbles[0],{age:.51,r:.135});
  b.suds.push({x:.49,y:-.09,r:.146,amount:.13,at:-.1});
  for(const [x,y] of [[-.25,.62],[.61,1.72],[.49,.936]]){
    assert.ok(g.hit(x,y));
    assert.equal(g.down(x,y,2),false);
    assert.ok(!g.responding&&!g.touch);
    assert.equal(g.driver,1);
  }
  g.up(-.44,1.56,false,1);
  assert.equal(g.driver,null);
  step(.08);
  assert.ok(!g.response&&b.bubbles.length===1);
});

test('a tap on cheek foam pops it before the two-finger squeeze can see it',()=>{
  const {g,b,step}=bath();
  b.bubbles.length=0;
  b.suds.push({x:.64,y:-.04,r:.15,amount:.13,at:-.1});
  g.down(-.64,.966,1);
  assert.ok(g.response?.cheek);
  g.down(.64,.966,2);step(.08);
  assert.equal(g.driver,2);assert.equal(b.suds.length,0);
  assert.equal(g.response.id,1);assert.ok(!g.response.pinch);
  g.up(.64,.966,false,2);g.up(-.64,.966,true,1);
  assert.equal(g.driver,null);assert.equal(g.response,null);
});

test('only a manual scrub and rinse earns one bath, restores the outfit and remembers the duck',()=>{
  for(const hz of [20,30,60,120])for(const calm of [true,false]){
    const {g,b,step,stroke,events}=bath(hz,calm);
    assert.equal(g.hat,'plain');assert.equal(g.pose.hat,'plain');assert.equal(g.memory.hat,'bow');
    const unlocked=milestones.find(row=>row[0]==='bath')[2];
    assert.ok(!unlocked(g.memory));assert.equal(favourite(g.memory),'duck');
    for(let i=1;i<=2;i++){
      stroke();assert.ok(b.ready&&b.suds.length>0);
      assert.equal(g.score,i-1);assert.equal(g.driver,null);
      const before=structuredClone(b.suds);
      b.choose('rinse');step(8.7);
      assert.deepEqual(b.suds,before);assert.equal(b.shower,false);
      assert.equal(g.score,i-1);assert.equal(b.wet,0);
      g.down(-.61,1.59);step(.43);assert.ok(b.shower&&b.wet>0);
      g.drag(.72,1.61);g.up(.72,1.61);
      assert.equal(g.score,i);assert.equal(g.memory.bath,i);
      assert.equal(b.suds.length,0);assert.equal(b.foam,0);
      assert.equal(b.tool,'rinse');assert.ok(!b.held&&!b.shower);
      assert.ok(unlocked(g.memory));
      g.down(0,1.687);step(.59);g.up(0,1.687);step(2);
      assert.equal(g.score,i);assert.equal(b.tool,'rinse');
    }
    assert.equal(events.filter(([k,v,icon])=>k==='hint'&&icon==='bath').length,1);
    g.endGame();step(.31);
    assert.equal(g.hat,'bow');assert.equal(g.pose.hat,'bow');
    assert.equal(normalize(g.memory).bath,2);
    assert.equal(g.play,null);assert.equal(g.action.name,'idle');
  }
});

test('lighter graphics keep the duck, suds and score with fewer spray particles',()=>{
  const {g,b,step,stroke,tap}=bath(24);
  g.fx.density=.21;
  stroke();b.duck.peep();
  b.choose('style');
  for(let i=0;i<5;i++){tap(0,2.1);step(.14)}
  assert.ok(b.bubbles.length>0&&b.bubbles.length<=8);
  assert.ok(g.pose.submerged);
  b.choose('rinse');
  g.down(-.89,2.1);
  for(let i=0;i<68;i++){
    g.drag(-.89+1.78*i/67,2.1);step(1/24);
    assert.ok(b.drops.length<=10);
  }
  g.up(.89,2.1);
  assert.equal(g.score,1);assert.equal(b.foam,0);
  g.endGame();step(1/24);
  assert.ok(!g.pose.submerged);
});

test('the comb only shapes existing foam and a local rinse can remove one bunny ear',()=>{
  const {g,b,step,tap,stroke}=bath();
  stroke();
  const amount=b.foam;
  b.choose('style');assert.equal(b.foam,amount);assert.equal(b.crown,0);
  const seen=new Set();
  for(let i=0;i<hairstyles.length;i++){
    tap(0,2.067);step(.27);seen.add(b.hair);
  }
  assert.deepEqual(seen,new Set(hairstyles));
  const style=b.hair;
  g.down(.39,2.11);g.drag(-.23,2.12);step(.31);
  assert.notEqual(b.hair,style);
  g.drag(.46,2.76);step(.34);assert.equal(b.hair,style);
  assert.ok(b.bend>.11&&b.height>.14);
  g.drag(.44,1.656);step(.12);assert.ok(b.height<-.1);
  g.up(.44,1.656);step(1.7);assert.ok(Math.abs(b.bend)<.01);
  g.down(0,2.24);g.up(0,2.24,true);assert.equal(b.hair,style);
  g.down(.39,2.11);g.drag(-.32,2.13);g.up(-.32,2.13);
  assert.equal(b.hair,'bunny');step(1.56);
  assert.equal(b.foam,amount);assert.equal(g.score,0);
  b.choose('rinse');step(3);
  assert.equal(g.score,0);assert.equal(b.foam,amount);
  tap(0,.691);assert.equal(b.foam,amount);
  g.down(-.65,2.28);step(.597);g.up(-.65,2.28);
  assert.equal(b.locks[0],0);assert.equal(b.locks[2],1);
  const left=b.foam;step(5);
  assert.ok(left<amount&&left>0);assert.equal(b.foam,left);
  g.down(-.94,1.88);g.drag(.93,1.886);g.up(.93,1.886);
  assert.equal(g.score,1);assert.equal(b.height,0);assert.equal(b.foam,0);
});

test('one continuous water sound per stroke, with no spray between strokes',()=>{
  const {b,g,step,events}=bath();
  const stream=()=>events.filter(([key])=>key==='rinse').map(([,on])=>on);
  b.choose('rinse');step(.46);
  assert.deepEqual(stream(),[]);
  g.down(0,1.3);
  for(let i=0;i<80;i++){
    g.drag(.37*Math.sin(i/9),1.66);step(.025);
  }
  assert.deepEqual(stream(),[true]);
  assert.ok(events.some(([key,x,y])=>key==='water'&&x>.31&&y===1.66));
  assert.ok(!events.some(([key])=>key==='puff'));
  g.drag(1.48,1.61);step(.49);g.drag(1.49,1.41);
  assert.deepEqual(stream(),[true,false]);
  g.drag(-.4,1.26);step(.178);g.up(-.4,1.26,true);
  assert.deepEqual(stream(),[true,false,true,false]);
  g.down(.34,1.41);g.up(.34,1.41);
  assert.deepEqual(stream(),[true,false,true,false,true,false]);
});

test('a shower follows the captured pointer, pauses off the fur, and stops on release, cancel or exit',()=>{
  const {g,b,step,tool,tap}=bath();
  b.choose('wash');
  tap(-.671,1.574);tap(.671,1.574);
  assert.equal(b.suds.length,2);
  const start=b.foam;
  tool('rinse',7);
  assert.equal(g.bathTool('style',0,-1,8),false);
  g.drag(1.44,2.17,7);step(.49);
  assert.equal(b.foam,start);assert.equal(b.shower,false);
  g.drag(.671,1.574,7);step(.08);
  assert.ok(b.shower&&b.foam<start&&b.foam>0);
  assert.equal(b.suds.length,1);assert.ok(b.suds[0].x<0);
  g.drag(1.481,2.17,7);step(.51);assert.equal(b.shower,false);
  g.drag(.56,1.73,7);assert.ok(b.shower);
  g.up(0,0,true,7);
  const left=b.foam;step(5);
  assert.ok(!b.shower&&b.held===null);
  assert.equal(b.foam,left);assert.equal(g.score,0);
  tool('rinse',8);g.drag(-.671,1.574,8);step(.3);
  assert.equal(g.score,0);assert.equal(b.foam,0);assert.equal(b.tool,'rinse');
  g.up(-.671,1.574,false,8);assert.ok(!b.shower);
  g.down(0,1.17,9);assert.ok(b.shower);
  g.endGame();g.up(0,.8,false,9);step(.34);
  assert.equal(g.driver,null);assert.equal(g.response,null);assert.equal(g.name,'idle');
  assert.ok(!b.held&&!b.shower);assert.equal(g.bathTool('style',0,.8,1),false);
});

test('soap near the eyes makes Crest squint and sneeze without cleaning the rest of the coat',()=>{
  for(const hz of [20,30,60,120])for(const calm of [false,true]){
    const {g,b,step,tap,events}=bath(hz,calm);
    b.choose('wash');tap(-.579,1.763);
    const dab=structuredClone(b.suds[0]);
    tap(.385,1.167);step(.114);
    const before=b.foam;
    assert.ok(b.squint&&g.pose.open<.1);
    step(1.039-b.sniff);
    assert.ok(b.flecks.length>0&&b.flecks.length<=(calm?4:12));
    assert.deepEqual(b.suds[0],dab);assert.ok(b.foam<before&&b.foam>0);
    assert.ok(g.pose.open<.4);
    assert.equal(b.tool,'wash');assert.equal(g.score,0);assert.equal(g.name,'watch');
    step(1.04);assert.equal(b.flecks.length,0);
    assert.equal(b.squint,false);assert.ok(!b.shower);
    assert.ok(!events.some(([k,v])=>k==='spawn'&&v==='star'));
    tap(.389,1.16);step(2);
    assert.equal(events.filter(([k,v])=>k==='say'&&v==='achoo').length,1);
    b.choose('rinse');g.down(.365,1.17);step(.196);
    assert.ok(b.shower&&g.pose.open<.01);g.up(.365,1.17);
    step(.37);assert.ok(!b.shower&&g.pose.open<.3);
    step(.77);assert.ok(!b.squint);
    assert.deepEqual(b.suds[0],dab);
  }
});

test('rinsing the nose before the tickle builds cancels the sneeze',()=>{
  const {g,b,tap,step,events}=bath();
  b.choose('wash');tap(.005,1.05);step(.156);
  assert.ok(b.sniff<0);
  b.choose('rinse');tap(.005,1.05);step(2.4);
  assert.equal(g.score,0);
  assert.ok(!events.some(([k,v])=>k==='say'&&v==='achoo'));
  assert.ok(!b.foam&&!b.flecks.length);
});

test('tapping the moving foam on either rim pops a little cluster and leaves open water splashable',()=>{
  for(const calm of [false,true])for(const hz of [20,60]){
    const {g,b,tap,step,events}=bath(hz,calm);
    // A randomly drifting bubble can cover the rim and correctly win
    // the hit test. Isolate the rim, as in the duck test below.
    b.bubbles.length=0;b.nextBubble=Infinity;
    b.duck.x=0;
    for(const x of [-1.226,1.226,-.86]){
      const near=b.rim.find(v=>Math.abs(v.x-x)<.012&&v.phase!==undefined);
      assert.ok(near);
      tap(near.x,rimY(near,b.time,b));step(.16);
      assert.ok(b.rim.some(v=>Math.abs(v.x-x)<.19&&rimScale(v,b.time)===0));
      assert.equal(b.splash,0);assert.equal(g.driver,null);
      assert.ok(!b.held&&!g.responding);
    }
    assert.equal(events.filter(([k,v])=>k==='spawn'&&v==='ring').length,3);
    assert.equal(b.popRun,0);
    assert.ok(!b.hasFoam&&!b.ready&&!g.score);
    step(2.84);
    assert.ok(b.rim.every(v=>rimScale(v,b.time)===1));
    tap(0,.098);assert.ok(b.splash>0);
    b.choose('wash');tap(1.22,.19);assert.ok(!b.foam&&b.tool==='wash');
  }
});

test('foam below the duck pops without grabbing it, and both sides of the duck can still be picked up',()=>{
  for(const side of [-1,1]){
    const {b,g,tap}=bath();
    b.bubbles.length=0;
    const d=b.duck;
    d.x=side*1.126;d.y=.529;d.facing=side;
    tap(d.x,.21);
    assert.ok(b.popAt>0&&b.rim.some(v=>v.refill>b.time));
    assert.equal(d.quack,-8);assert.ok(!d.reply);
    // Moving the duck over the waterline still leaves its belly grabbable.
    d.x=.25*side;d.y=.505;
    g.down(d.x,d.y-.154);
    assert.equal(b.held,'duck');assert.ok(d.quack>0);
    g.up(d.x,d.y);
    assert.ok(!b.held&&d.reply);
  }
});

test('visible bubbles in front of Crest pop without petting, faded bubbles let a pat through',()=>{
  const {g,b,tap,step,events}=bath();
  b.bubbles.length=0;
  b.blob(0,1.74);b.blob(.472,1.165);
  for(const v of b.bubbles){v.age=.5;v.r=.129}
  const [high,low]=b.bubbles;
  assert.ok(g.hit(high.x,high.y));
  tap(high.x,high.y);assert.deepEqual(b.bubbles,[low]);
  assert.ok(!g.response);assert.equal(events.filter(([k])=>k==='bubble').length,1);
  tap(low.x,low.y);assert.equal(b.bubbles.length,1);assert.ok(g.response);
  step(.61);
  b.choose('rinse');tap(0,1.341);
  assert.equal(events.filter(([k,v])=>k==='rinse'&&v).length,1);
  assert.equal(g.score,0);
});

test('putting down the sponge lets fingers pop each cheek patch without completing a bath',()=>{
  const {g,b,tap,step,events}=bath();
  b.choose('wash');tap(-.486,1.12);tap(.437,1.12);
  b.choose('wash');step(.173);
  assert.ok(b.squint&&b.suds.length===2);
  b.bubbles.length=0;
  const pop=()=>{
    const f=coatFrame(g.pose),{x,y}=b.suds[0];
    tap(f.x+x*f.a-y*f.b,f.y+x*f.b+y*f.a);
  };
  pop();assert.equal(b.suds.length,1);
  pop();assert.equal(b.suds.length,0);
  assert.equal(b.effort,0);step(2.35);
  assert.ok(!events.some(([k,v])=>k==='say'&&v==='achoo'));
  assert.equal(g.score,0);assert.ok(!b.squint&&!b.shower&&!b.hasFoam);
});

test('touching a tilted foam hairstyle shrinks only that lock and still allows a final rinse',()=>{
  for(let i=0;i<hairstyles.length;i++){
    const {g,b,tap,step,stroke}=bath();
    stroke();b.choose('style');
    for(let n=0;n<=i;n++)tap(0,2.104);
    step(.37);
    b.choose('style');b.bubbles.length=0;
    const f=hairFrame(b),a=Math.cos(f.angle),s=Math.sin(f.angle);
    // Tap the outer bead along the base shared by all five styles.
    const x=(.496+f.shear*.138)*f.w,y=.138*f.h;
    tap(f.x+x*a-y*s,f.y+x*s+y*a);
    assert.deepEqual(b.locks,[1,1,.5],b.hair);assert.ok(b.hasFoam);
    assert.equal(g.score,0);assert.ok(!g.responding);
    b.choose('rinse');g.down(-.78,1.949);g.drag(.89,2.072);g.up(.89,2.072);
    assert.equal(g.score,1);assert.equal(b.foam,0);assert.ok(!b.shower);
  }
});

test('the duck bobs, coasts and draws a look, a splash and shake stay bounded on a busy phone',()=>{
  for(const calm of [true,false]){
    const {g,b,step,stroke,tap,events}=bath(30,calm);
    g.down(b.duck.x,b.duck.y);
    assert.equal(b.held,'duck');g.drag(.68,.42);step(.163);
    assert.ok(b.duck.y>.63&&b.duck.x>.43&&g.focus.x>0);
    g.up(.68,.42);const x=b.duck.x;step(.124);
    assert.ok(b.duck.x>x&&b.drops.length>0);
    assert.ok(events.some(([k,v])=>k==='clip'&&v==='peep'));
    step(.9);tap(0,-.12);assert.ok(b.splash>0);
    stroke();b.choose('style');tap(0,2.1);const style=b.hair;
    g.shake('light');assert.notEqual(b.hair,style);
    b.choose('wash');
    for(let i=0;i<118;i++){
      if(i%11===0)g.shake('light');
      else tap(.843*Math.sin(i*.204),1.534+.244*Math.sin(i*.683));
      step(.036);
      assert.ok(Math.abs(b.duck.x)<=1.256);
      assert.ok(b.suds.length<=56&&b.bubbles.length<=(calm?6:15)&&b.drops.length<=(calm?10:43));
      const p=solveRig(g.pose);
      assert.ok(p.arms.every(arm=>arm.b.every(Number.isFinite)));
    }
    assert.equal(g.score,0);
    const kept=structuredClone(b.suds);
    step(8);
    assert.deepEqual(b.suds,kept);assert.equal(b.drops.length,0);
    assert.ok(b.bubbles.length<=7);
  }
});
test('Crest leans in, reaches the duck with the near paw and sends it across the tub',()=>{
  for(const hz of [20,30,60,120])for(const calm of [false,true])for(const x of [-1.17,-.87,-.443,0,.492,.841,1.17]){
    const {g,b,step,events}=bath(hz,calm);
    const d=b.duck;
    d.x=x;d.next=b.time+.08;
    let last,previous,maxLift=0;
    for(let i=0;i<hz*1.76;i++){
      step(1/hz);
      const a=d.paddle;
      if(!a)continue;
      const p=solveRig(g.pose),index=a.side>0?1:0,arm=p.arms[index];
      const paw=projectPoint(p,...arm.b);
      assert.ok(Math.abs(paw.x)<g.stage.half-.172);
      assert.ok(footClearance(p,arm,index,32)<.007);
      if(previous){
        const dist=Math.hypot(previous.x-paw.x,previous.y-paw.y,previous.z-paw.z);
        assert.ok(dist*hz<6.56,'paw jumped at '+x+' '+hz+' '+i);
      }
      previous=paw;
      if(!a.struck){
        assert.equal(d.x,x);
        maxLift=Math.max(maxLift,paw.y);
      }else if(!last){
        const distance=Math.hypot(paw.x-d.x,paw.y-d.y);
        assert.ok(maxLift>paw.y+.058,'lift first');
        assert.ok(distance>.24&&distance<.389,'missed duck '+distance);
        assert.ok(d.v*a.side<0);
        last=a;
      }
    }
    assert.ok(last?.laughed);
    assert.ok(d.x*last.side<-.29);
    assert.equal(events.filter(([k,v])=>k==='clip'&&v==='peep').length,1);
    assert.equal(g.score,0);assert.equal(b.foam,0);assert.equal(b.tool,null);
  }
});

test('the player can intercept a pass, pause it and get a playful return without changing tools',()=>{
  const {g,b,step,events}=bath();
  const d=b.duck;d.next=b.time+.02;
  step(.857);assert.ok(d.paddle.struck);
  b.choose('wash');
  g.down(d.x,d.y);assert.equal(b.held,'duck');
  g.drag(.84,.49);step(2.5);
  assert.ok(Math.abs(d.x-.84)<.01&&!d.paddle);
  g.up(.84,.49);step(.097);
  assert.ok(Math.abs(d.x-.84)<.01&&d.v===0);
  step(.91);
  assert.ok(d.paddle.responding&&d.paddle.struck&&d.v<0);
  step(.469);assert.ok(events.some(([k,v])=>k==='spawn'&&v==='heart'));
  assert.equal(g.score,0);assert.equal(b.foam,0);assert.equal(b.tool,'wash');
  step(1.38);assert.equal(d.paddle.side,-1);
  step(.625);assert.ok(d.paddle.struck&&d.v>0);
  assert.equal(b.tool,'wash');
});

test('a player’s stroke cancels a pending duck tap and the duck waits through a shower',()=>{
  const {g,b,step}=bath();
  const d=b.duck;d.next=b.time+.04;
  step(.52);assert.ok(d.paddle&&!d.paddle.struck);
  const x=d.x;
  b.choose('rinse');g.down(.54,1.34);step(5.2);
  assert.ok(b.shower&&!d.paddle);assert.equal(d.x,x);
  g.up(.54,1.34);step(.55);assert.equal(d.x,x);
  step(3.21);assert.ok(d.x>x);
});
