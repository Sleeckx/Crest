import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {seeded} from '../src/math.js';
import {Chatter,inflect,phrases,pronounce} from '../src/chirp.js';
import {friends} from '../src/friends.js';
import {PhoneCall} from '../src/phone.js';
import {Topics} from '../src/conversation.js';

// Render the actual, embedded recordings through Chrome's audio graph.
// The phone phrases go through the same guest pitch, spacing and filters.
const random=seeded(88);
const lines=Object.keys(phrases).map(word=>({parts:pronounce(word,.52)}));
for(const [tone,bag] of Object.entries(new Chatter().lines)){
  for(const sentence of bag.words)lines.push({...inflect(sentence,tone,random),whisper:tone==='secret'});
}
for(const guest of friends){
  const c=new PhoneCall(-1,guest,new Topics());
  c.turn=2;
  for(const [text,tone] of [['ma mi rri ki pu','curious'],['ki lu pi pu','curious'],['ru ki ma lu','notice']]){
    c.conversation.next=()=>inflect(text,tone,random);
    c.speak({sound:{say:line=>{lines.push(line)}}},2);
    c.turn++;
  }
}

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:360,height:748}});
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1);
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  const result=await page.evaluate(async lines=>{
    const rate=24000,buffers=new Map();
    function make(seconds){
      const ctx=new OfflineAudioContext(1,rate*seconds,rate);
      return Object.assign(Object.create(__crest.audio),{
        ctx,buffers,master:ctx.destination,voice:null,lastVoice:-10,whisper:null,earpiece:null
      });
    }
    const a=make(2*lines.length),joins=[],breaths=[],errors=[];
    let next=.11;
    const near=(a,b)=>Math.abs(a-b)<.00001;
    for(const line of lines){
      a.voice=null; // Place isolated phrases on the same timeline.
      const v=await a.say(line,.62,1,next);
      next=v.end+.11;
      for(const [i,n] of v.notes.entries()){
        const p=line.parts[i],prev=line.parts[i-1];
        if(!near(n.src.playbackRate.value,p.pitch))errors.push('pitch changed');
        if(!i)continue;
        const left=v.notes[i-1];
        if(prev.pause>=(line.spacing||0)){
          if(n.attack||left.release||!near(n.time-left.end,prev.pause))errors.push('lost breath');
          breaths.push((left.end+n.time)*.5);
          continue;
        }
        if(!n.attack||n.attack!==left.release)throw Error('missing join '+left.name+' '+n.name);
        const t=(n.attack.from+n.attack.to)*.5;
        joins.push(t);
        const mouth=a.mouth.call({ctx:{state:'running',currentTime:t},voice:v});
        if(!near(mouth.wide,(prev.wide+p.wide)*.5)||mouth.remote!==line.remote||!(mouth.level>0))
          errors.push('lip mismatch '+left.name+' '+n.name);
      }
    }
    if(next>a.ctx.length/rate)throw Error('render too short');
    const data=(await a.ctx.startRendering()).getChannelData(0);
    // Longest quiet stretch (-44 dBFS, 5 ms blocks) at each seam.
    function quiet(x,t){
      let longest=0,count=0;
      const n=rate*.005,m=Math.floor(t*rate);
      for(let i=m-10*n;i<m+10*n;i+=n){
        let e=0;
        for(let j=i;j<i+n;j++)e+=x[j]**2;
        count=e/n<.0063**2?count+5:0;
        longest=Math.max(count,longest);
      }
      return longest;
    }
    const gaps=joins.map(t=>quiet(data,t)).sort((a,b)=>a-b);
    const rests=breaths.map(t=>quiet(data,t));
    // Interrupt inside a crossfade, while another word is still waiting.
    const short=make(2);
    const v=await short.say(lines[0],.49);
    const {from,to}=v.notes[1].attack;
    const paused=short.ctx.suspend((from+to)/2);
    const pending=short.ctx.startRendering();
    await paused;
    const cut=short.ctx.currentTime;
    short.hush();
    await short.ctx.resume();
    const samples=(await pending).getChannelData(0);
    const leaked=samples.subarray((cut+.11)*rate).some(x=>Math.abs(x)>.0001);
    return {errors,count:gaps.length,median:gaps[gaps.length>>1],worst:gaps.at(-1),
      breaths:rests.length,shortest:Math.min(...rests),leaked,muted:!short.voice};
  },lines);
  assert.deepEqual(result.errors,[]);
  assert.ok(result.count>140&&result.median<=5&&result.worst<=35,JSON.stringify(result));
  assert.ok(result.breaths>75&&result.shortest>=15,JSON.stringify(result));
  assert.ok(result.muted&&!result.leaked);
  console.log(lines.length,'spoken lines. Within words, median and worst quiet stretches in ms',result);
}finally{await browser.close()}
