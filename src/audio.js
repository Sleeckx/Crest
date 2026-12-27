import {clamp,rand} from './math.js';
import {phrases,pronounce,laughs,treatVoices} from './chirp.js';
import {speechTiming,shapeVoice,blend} from './speech.js';
import {tracks,songs,guitarSongs,bpm} from './jam.js';
import {guitarChart,readGuitar,guitarKey,maxGuitarBytes,pickSeconds} from './guitar.js';
import {vocalSongs,vowels,pitchAt} from './singing.js';
const samples=__CLIPS__;
const isLaugh=name=>Object.hasOwn(laughs,name);

export class Sound {
  constructor(music=true){
    this.music=music;this.mode="day";
    this.ctx=null;this.pause=false;
    this.decoding=new Map();this.buffers=new Map();this.loops=new Map();this.desired=new Map();
    this.lastVoice=-10;this.lastPop=-10;this.song='dance';this.sequence=0;
    this.voices=new Set();this.voiceOrder=0;this.lastEffects=new Map();this.singOrder=0;
    this.guitars=Object.fromEntries(guitarSongs.map(name=>[name,readGuitar(samples[name])]));
    this.bundledGuitar=this.guitars.rock;
    try{
      const data=localStorage.getItem(guitarKey);
      if(data&&data.length<=Math.ceil(maxGuitarBytes/3)*4){
        const local=readGuitar(data);
        if(local.chart)this.guitars.rock=local;
      }
    }catch{} // A single-file game also works when storage is disabled.
  }
  async setGuitar(file){
    let guitar=this.bundledGuitar,buffer;
    if(file){
      if(!file.size||file.size>maxGuitarBytes)return false;
      const bytes=new Uint8Array(await file.arrayBuffer());
      const chart=guitarChart(bytes);
      if(!chart)return false;
      const sample=bytes.toBase64();
      buffer=await this.ctx.decodeAudioData(bytes.buffer).catch(()=>null);
      if(!buffer||Math.abs(buffer.duration-chart.beats*60/chart.bpm)>.08)return false;
      localStorage.setItem(guitarKey,sample);
      guitar={sample,chart};
    }else localStorage.removeItem(guitarKey);
    this.guitars.rock=guitar;
    this.buffers.delete('rock');this.decoding.delete('rock');
    if(this.mode==='performance'&&this.song==='rock'){
      if(buffer&&this.music)this.buffers.set('rock',Promise.resolve(buffer));
      this.desired.delete('music');
      this.setScene('performance',true);
    }
    return true;
  }
  unlock() {
    if(this.pause)return;
    if(!this.ctx){
      try{
        const c=new AudioContext({latencyHint:'interactive'});
        this.ctx=c;this.master=c.createGain();this.master.gain.value=.78;
        const comp=c.createDynamicsCompressor();
        comp.threshold.value=-11;comp.knee.value=9;comp.ratio.value=5;comp.attack.value=.006;comp.release.value=.15;
        this.master.connect(comp);comp.connect(c.destination);
        // Keep backing tracks and imported guitar parts on this phone.
        // Only the pet/effects bus feeds a live garden call.
        this.localMusic=c.createGain();this.localMusic.gain.value=.78;this.localMusic.connect(comp);
        const noise=c.createBuffer(1,c.sampleRate*.5,c.sampleRate);
        const f=noise.getChannelData(0);for(let i=0;i<f.length;i++)f[i]=Math.random()*2-1;
        this.noise=noise;
        // Decode the most common greeting and touch sounds first. The rest are lazy.
        for(const name of ['mi','lu','pu','bi','purr','giggle'])this.buffer(name);
        this.setScene(this.mode,true);
      }catch{this.ctx=null;return}
    }
    if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
  }
  buffer(name){
    if(!this.ctx||!samples[name])return;
    if(!this.buffers.has(name)){
      // Several quick skips can circle back to an unfinished decode.
      // Share it instead of decoding another copy of a whole backing track.
      if(!this.decoding.has(name)){
        const sample=this.guitars[name]?.sample||samples[name];
        const bytes=Uint8Array.fromBase64(sample.slice(sample.indexOf(',')+1));
        const ready=this.ctx.decodeAudioData(bytes.buffer).catch(()=>null)
          .finally(()=>{if(this.decoding.get(name)===ready)this.decoding.delete(name)});
        this.decoding.set(name,ready);
      }
      this.buffers.set(name,this.decoding.get(name));
      if(tracks.includes(name)){
        for(const other of tracks)if(other!==name)this.buffers.delete(other);
      }
    }
    return this.buffers.get(name);
  }
  setSong(name){
    const changed=name!==this.song;
    if(changed)this.stopSinging();
    this.song=songs.includes(name)?name:'dance';
    if(samples[name+'-picks'])this.buffer(name+'-picks');
    else if(this.guitars[name])for(const chord of ['strum','chunk'])this.buffer(chord);
    if(name==='drumset')for(const pad of ['tom','splash','snare','kick'])this.buffer(pad);
    if(vocalSongs.includes(name))for(const word of vowels)this.buffer('vo-'+word);
    if(changed&&this.mode==='performance')this.setScene('performance',true);
  }
  setMusic(music,time=0) {
    this.music=music;
    if(!music&&this.wantedVoice==='hum')this.hush();
    if(!music)this.stopSinging();
    this.setScene(this.mode,true,time);
  }
  setScene(mode,force=false,time=0) {
    if(mode===this.mode&&!force)return;
    if(this.mode==='performance'&&mode!=='performance')this.stopSinging();
    this.mode=mode;
    const track=mode==='performance'?this.song:mode==='nap'?'moon':'home';
    const levels={dance:.252,rock:.236,adios:.236,pretender:.236,techno:.234,drumset:.263,sing:.202,groove:.195,skip:.187,home:.118,moon:.069};
    this.loop(track,this.music,levels[track],mode==='performance'?time:0);
    this.loop('purr',mode==='purr'||!!this.stroking,.52);
  }
  caress(on){
    if(!!this.stroking===on)return;
    this.stroking=on;
    this.loop('purr',on||this.mode==='purr',.52);
  }
  suspend(value){
    this.pause=value;
    if(!this.ctx)return;
    if(value&&this.desired.get('rinse')?.wanted)this.rinse(false);
    if(value)this.ctx.suspend().catch(()=>{});
    else this.ctx.resume().catch(()=>{});
  }
  schedule(name,buffer,pitch,volume,time,pick,output=this.master){
    const c=this.ctx,src=c.createBufferSource(),g=c.createGain();
    src.buffer=buffer;src.playbackRate.value=pitch;g.gain.value=volume;
    src.connect(g);g.connect(output);
    if(pick===undefined)src.start(time);
    else src.start(time,pick*pickSeconds,pickSeconds);
    return {src,g,name,time};
  }
  async clip(name,volume=.46,pitch=1,channel='fx',delay=0,pick) {
    if(channel==='voice')return this.say(name,volume,pitch,delay);
    const c=this.ctx;if(!c||this.pause)return;
    const when=c.currentTime+delay;
    if(when-(this.lastEffects.get(name)??-1)<.038)return;
    this.lastEffects.set(name,when);
    const buffer=await this.buffer(name);
    if(!buffer||this.pause||c.currentTime-when>.45)return;
    return this.schedule(name,buffer,pitch,volume,Math.max(when,c.currentTime),pick,
      pick===undefined?this.master:this.localMusic);
  }
  // One voice channel, even for calls made from several syllables. Cancelling a
  // question cancels any future syllables as well as the sound already playing.
  async say(name,volume=.39,pitch=1,delay=0,preview=false){
    const c=this.ctx;if(!c||this.pause)return;
    const line=typeof name==='object'?name:null;
    if(line)name=line.phone?'phone':'chat';
    const when=c.currentTime+delay,laugh=isLaugh(name);
    if(!preview&&name!=='peep'&&when-this.lastVoice<.242&&(!laugh||isLaugh(this.wantedVoice)))return;
    const order=++this.voiceOrder;
    this.lastVoice=when;this.wantedVoice=name;
    const rate=pitch*rand(.979,1.037);
    const speaking=!!line||Object.hasOwn(phrases,name),treat=treatVoices[name]?.style;
    const parts=line?line.parts:speaking?pronounce(name,++this.sequence*2.347,rate)
      :[{name,pitch:rate,gain:1,pause:0,wide:1}];
    const buffers=await Promise.all(parts.map(p=>this.buffer(p.name)));
    if(this.voiceOrder!==order||buffers.some(b=>!b)||this.pause||c.currentTime-when>.525)return;
    const start=Math.max(c.currentTime+.002,when);
    const timing=speechTiming(parts,buffers,start,line?.spacing);
    this.cutVoice(.032);
    let output=this.master;
    if(line?.remote&&!this.earpiece){
      // A warm, small speaker sound for the other end of the phone.
      const low=c.createBiquadFilter(),high=c.createBiquadFilter();
      low.type='lowpass';low.frequency.value=3750;low.Q.value=-.5;
      high.type='highpass';high.frequency.value=590;high.Q.value=-.5;
      high.connect(low);low.connect(this.master);this.earpiece=high;
    }
    if(line?.remote)output=this.earpiece;
    if(line?.whisper){
      // Take a little of the voiced fundamental out of a hushed aside,
      // leaving the soft consonants audible at its much lower volume.
      if(!this.whisper){
        this.whisper=c.createBiquadFilter();this.whisper.type='lowshelf';
        this.whisper.frequency.value=1040;this.whisper.gain.value=-4;
        this.whisper.connect(this.master);
      }
      output=this.whisper;
    }
    const notes=parts.map((p,i)=>{
      const {time,end,attack,release}=timing[i];
      const note=this.schedule(p.name,buffers[i],p.pitch,p.gain*volume,time,undefined,output);
      Object.assign(note,{end,attack,release,wide:p.wide,laugh:p.laugh});
      if(attack||release)shapeVoice(note,p.gain*volume);
      return note;
    });
    this.voice={name,notes,start,end:notes.at(-1).end,speaking,laugh,preview,treat,tone:line?.tone,remote:line?.remote};
    return this.voice;
  }
  // Drive the mouth with a short window of the actual recorded waveforms.
  mouth(){
    const v=this.voice;
    if(!v||(!v.speaking&&!v.laugh&&!v.treat)||v.preview||!this.ctx||this.ctx.state!=='running')return;
    const time=this.ctx.currentTime;
    if(time<v.start||time>v.end)return;
    let power=0,wide=0,laugh=v.laugh;
    for(const n of v.notes){
      if(time<n.time||time>n.end||n.attack&&time<n.attack.from||n.release&&time>=n.release.to)continue;
      const b=n.src.buffer,y=b.getChannelData(0),idx=(time-n.time)*n.src.playbackRate.value*b.sampleRate;
      const from=Math.max(0,Math.floor(idx-.017*b.sampleRate)),to=Math.min(y.length,idx+.024*b.sampleRate);
      let sum=0;
      for(let i=from;i<to;i+=8)sum+=y[i]*y[i];
      laugh||=n.laugh;
      const drive=laugh&&laughs[n.name]?.gain<.9?6.72:4.42;
      const weight=blend(n,time)**2;
      power+=sum*8/Math.max(1,to-from)*drive**2*weight;
      wide+=n.wide*weight;
      if(!n.release||time<n.release.from)break;
    }
    const level=clamp(Math.sqrt(power));
    // A contented hum is mostly closed-mouth, with a tiny smiling flutter.
    if(v.treat==='savor')return {level:level*.19,wide:1.04};
    return {level,wide:wide||.84,laugh,remote:v.remote};
  }
  cutVoice(fade){
    if(!this.voice)return;
    for(const n of this.voice.notes)this.end(n,fade);
    if(this.voice.home&&this.voice.home===this.loops.get('home')&&this.voice.end>this.ctx.currentTime){
      const gain=this.voice.home.g.gain,t=this.ctx.currentTime;
      gain.cancelAndHoldAtTime(t);gain.setTargetAtTime(this.voice.volume,t,.123);
    }
    this.voice=null;
  }
  hush(){
    if(['ask','wonder','again','mru','home','chat','phone','sleep','yawn','hum'].includes(this.wantedVoice)){
      this.voiceOrder++;this.cutVoice(.071);this.lastVoice=-10;this.wantedVoice=null;
    }
  }
  // A single, closed-mouth vowel glides along Crest's own singing part.
  // Keep the entire phrase on the interruptible voice channel so no note
  // can leak into a new activity or a resumed visit.
  async hum(tune){
    const c=this.ctx;
    if(!c||!this.music||this.pause||this.mode!=='day'||!vocalSongs.includes(tune.song))return;
    const order=++this.voiceOrder,when=c.currentTime;
    this.wantedVoice='hum';
    const buffer=await this.buffer('vo-lu');
    if(order!==this.voiceOrder||!buffer||!this.music||this.pause||this.mode!=='day'||c.currentTime-when>.4)return;
    this.cutVoice(.043);
    const start=c.currentTime+.006,end=start+tune.duration;
    const src=c.createBufferSource(),g=c.createGain(),filter=c.createBiquadFilter();
    src.buffer=buffer;src.loop=true;
    src.loopStart=.296;src.loopEnd=.296+22934/48000;
    filter.type='lowpass';filter.frequency.value=1040;filter.Q.value=-.68;
    src.connect(filter);filter.connect(g);g.connect(this.master);
    const curve=new Float32Array(Math.ceil(tune.duration*96)+1);
    const {notes}=tune;
    let j=0;
    for(let i=0;i<curve.length;i++){
      const time=i*tune.duration/(curve.length-1);
      if(notes[j+1]&&time>=notes[j+1].time)j++;
      const n=notes[j],age=time-n.time;
      let pitch=pitchAt(n.pitch,n.glides,age);
      if(n.tie&&age<.092){
        const prev=notes[j-1],from=pitchAt(prev.pitch,prev.glides,prev.duration);
        const k=age/.092;
        pitch=from+(pitch-from)*k*k*(3-2*k);
      }
      const bend=.118*Math.sin(time*28)*clamp(time*4)-.41*Math.exp(-time*21);
      curve[i]=2**((pitch+bend)/12);
    }
    src.playbackRate.setValueCurveAtTime(curve,start,tune.duration);
    g.gain.value=0;
    for(const [i,n] of notes.entries()){
      const at=start+n.time,to=notes[i+1];
      if(!n.tie)g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(i===0?.178:.161,at+Math.min(.121,n.duration*.34));
      g.gain.linearRampToValueAtTime(.148,at+n.duration*.69);
      if(to?.tie)g.gain.linearRampToValueAtTime(.097,start+to.time);
      else g.gain.linearRampToValueAtTime(0,at+n.duration);
    }
    // At startup the home loop may still be fading in. Return to its
    // intended level even if the player cancels before the first note.
    const home=this.loops.get('home'),volume=home?.volume;
    if(home){
      home.g.gain.setTargetAtTime(.009,c.currentTime,.112);
      home.g.gain.setTargetAtTime(volume,end,.231);
    }
    const voice=this.voice={name:'hum',notes:[{src,g,time:start,end}],start,end,home,volume};
    src.onended=()=>{
      if(this.voice===voice)this.voice=null;
      if(order===this.voiceOrder)this.wantedVoice=null;
    };
    src.start(start,src.loopStart);src.stop(end+.008);
    return this.voice;
  }
  end(record,fade) {
    const {g,src}=record,t=this.ctx.currentTime;
    if(record.attack||record.release)g.gain.cancelAndHoldAtTime(t);
    else g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0,t,fade*.26);
    try{src.stop(t+fade+.02)}catch{}
  }
  async loop(name,wanted,volume,offset=0){
    // Touch loops need their own channels so washing, petting and the
    // music switch can all be used independently.
    const channel=name==='purr'||name==='rinse'?name:'music';
    const request={name,wanted};
    const last=this.desired.get(channel);
    this.desired.set(channel,request);
    const c=this.ctx;
    if(!c)return;
    const current=channel==='music'?this.playingTrack:channel;
    const prev=this.loops.get(current);
    const stop=()=>{
      if(!prev)return;
      this.end(prev,channel==='music'?.185:channel==='rinse'?.082:.054);
      this.loops.delete(current);
      if(channel==='music')this.playingTrack=null;
    };
    if(!wanted){stop();return}
    if(prev&&current===name&&last?.name===name){
      prev.request=request;prev.volume=volume;prev.g.gain.setTargetAtTime(volume,c.currentTime,.075);return;
    }
    // Hold the previous dance until the new music is decoded. A later selection
    // invalidates this request, even if the player switches A -> B -> A.
    const transition=songs.includes(current)&&songs.includes(name);
    if(!transition)stop();
    const requested=c.currentTime;
    // A fresh tab performance starts on the first pick. Let Crest raise
    // the guitar while decoding. Returning from mute keeps the playhead.
    const pickup=!!this.guitars[name]?.chart&&offset===0;
    request.pickup=pickup;
    if(songs.includes(name)){
      // During a burst of skips, only the last choice needs decoding.
      const rapid=requested-this.lastPick<.115;
      this.lastPick=requested;
      if(rapid){
        await new Promise(resolve=>setTimeout(resolve,42));
        if(this.desired.get(channel)!==request)return;
      }
    }
    const buffer=await this.buffer(name);
    request.pickup=false;
    if(!buffer||this.desired.get(channel)!==request)return;
    if(transition)stop();
    if(channel==='music')this.playingTrack=name;
    const g=c.createGain(),src=c.createBufferSource();
    src.buffer=buffer;src.loop=true;g.connect(channel==='music'?this.localMusic:this.master);
    let stream;
    if(name==='rinse'){
      // One soft spray with a different starting point on each stroke.
      stream=c.createBiquadFilter();stream.type='lowpass';
      stream.frequency.value=6700;stream.Q.value=-.8;
      src.connect(stream);stream.connect(g);
      src.playbackRate.value=rand(.942,1.016);
      offset=rand(0,buffer.duration);
    }else src.connect(g);
    const attack=pickup?.004:name==='rinse'?.016:transition?.035:songs.includes(name)?.009:.134;
    const start=pickup?Math.max(c.currentTime,requested+.285):c.currentTime;
    g.gain.value=0;g.gain.setTargetAtTime(volume,start,attack);
    if(!pickup&&songs.includes(name))offset+=start-requested;
    // Chrome can round a resampled loop by a frame. Match its musical
    // length so the voice and pick stay in step over successive encores.
    if(vocalSongs.includes(name))src.playbackRate.value=buffer.duration*bpm[name]/(32*60);
    if(this.guitars[name]){
      const {chart}=this.guitars[name];
      src.playbackRate.value=buffer.duration*(chart?.bpm||bpm[name])/((chart?.beats||96)*60);
    }
    src.start(start,(offset*src.playbackRate.value)%buffer.duration);
    this.loops.set(name,{src,g,start,offset,request,stream,volume});
  }
  rinse(on){
    return this.loop('rinse',on,.365);
  }
  water(x,y){
    const flow=this.loops.get('rinse');
    if(!flow||this.pause)return;
    const t=this.ctx.currentTime,dt=t-(flow.changed??-1);
    if(dt<.045)return;
    // A faster sweep opens the spray, then it settles back onto soft
    // fur. Aiming down at the bath brings out the sound of the droplets.
    const speed=flow.changed===undefined?0:clamp(Math.hypot(x-flow.x,y-flow.y)/(4*dt));
    const splash=clamp((1.17-y)*1.78);
    flow.changed=t;flow.x=x;flow.y=y;
    flow.stream.frequency.setTargetAtTime(5780+1760*speed+2320*splash,t,.069);
    flow.g.gain.setTargetAtTime(.345+.111*speed+.032*splash,t,.065);
    flow.src.playbackRate.setTargetAtTime(.954+.048*speed+.039*splash,t,.111);
  }
  pet(energy,head,favourite=false){
    const purr=this.loops.get('purr');
    if(!purr||this.pause)return;
    const now=this.ctx.currentTime;
    if(now-(purr.changed??-1)<.045)return;
    purr.changed=now;
    const pace=(head?.966:1.027)+.19*energy+.026*Math.sin(now*3.1)
      +(favourite?-.042+.029*Math.sin(now*7.3):0);
    purr.src.playbackRate.setTargetAtTime(pace,now,.126);
    purr.g.gain.setTargetAtTime(.42+.187*energy+(favourite?.049:0),now,.093);
  }
  songTime(){
    const request=this.desired.get('music'),track=this.loops.get(this.song);
    if(request?.pickup&&request.name===this.song)return 0;
    if(!track||track.request!==request||this.ctx.state!=='running')return null;
    return Math.max(0,this.ctx.currentTime-track.start+track.offset);
  }
  stopSinging(){
    this.singOrder++;this.heldNote=null;
    for(const note of this.voices){
      if(note.end>this.ctx.currentTime)this.fadeNote(note,this.ctx.currentTime,.034);
    }
    this.voices.clear();this.sung=null;
  }
  fadeNote(note,cut,fade){
    const end=Math.min(note.end,cut+fade);
    if(end<=cut)return;
    note.g.gain.cancelAndHoldAtTime(cut);
    note.g.gain.linearRampToValueAtTime(0,end);
    note.src.stop(end+.008);
    for(const layer of note.layers)layer.stop(end+.008);
    note.end=end;
  }
  releaseNote(seconds){
    const held=this.heldNote;
    if(!held)return;
    held.seconds=seconds;
    const note=this.sung;
    if(!note||note.order!==held.order)return; // released while decoding
    const end=Math.min(note.end,Math.max(note.start+seconds,this.ctx.currentTime+.022));
    if(end<=this.ctx.currentTime)return;
    const cut=Math.max(this.ctx.currentTime,end-.104);
    this.fadeNote(note,cut,end-cut);
  }
  // A quiet instrumental line follows the exact same notes, one octave
  // under the lead. The second player adds the lower chord tone. Both
  // share the singer's gain so a release or a skip also cuts the ensemble.
  accompany(output,t,length,pitch,glides,harmony){
    if(!this.music||!harmony.length)return [];
    const c=this.ctx;
    this.waves??=new Map();
    if(!this.waves.has(this.song)){
      const partials={
        sing:[0,1,.43,.22,.141,.064,.043,.017],
        groove:[0,1,.21,.33,.06,.113,.021,.024],
        skip:[0,1,.46,.17,.036,.023]
      }[this.song];
      this.waves.set(this.song,c.createPeriodicWave(new Float32Array(partials.length),new Float32Array(partials)));
    }
    const play=(points,gain,main)=>{
      const osc=c.createOscillator(),level=c.createGain();
      if(main)osc.setPeriodicWave(this.waves.get(this.song));
      osc.connect(level);level.connect(output);
      // Let the keys define the pulse under the singer's softer glides.
      // Fade just before the next tone rather than bending the instrument.
      const hz=semi=>440*2**((semi-9)/12); // zero = middle C, below Crest's C5
      let last=t;
      for(const [offset,key] of points){
        if(offset>=length-.016)break;
        const at=t+offset;
        if(offset>0){
          level.gain.setTargetAtTime(gain*.17,Math.max(last,at-.037),.013);
        }else level.gain.setValueAtTime(0,t);
        osc.frequency.setValueAtTime(hz(key),at);
        level.gain.setTargetAtTime(gain,at,main?.014:.047);
        level.gain.setTargetAtTime(gain*(main?.63:.871),at+.087,.324);
        last=at;
      }
      osc.start(t);osc.stop(t+length+.012);
      return osc;
    };
    return [play([[0,pitch],...glides],.082,true),play(harmony,.041,false)];
  }
  async sing(word,pitch,duration,delay=0,interactive=false,glides=[],held=false,harmony=[]){
    const c=this.ctx;
    if(!c||this.pause||!interactive&&!this.music||!vocalSongs.includes(this.song)||this.mode!=='performance')return;
    const order=++this.singOrder;
    this.heldNote=held?{order}:null;
    const target=c.currentTime+delay;
    const buffer=await this.buffer('vo-'+word);
    if(!buffer||order!==this.singOrder||this.pause||target<c.currentTime-.16)return;
    const t=Math.max(target,c.currentTime+.002);
    const g=c.createGain(),src=c.createBufferSource();
    const length=this.heldNote?.seconds??duration;
    // The sample has one consonant, followed by a phase-matched region of
    // sustained vowel. Loop only that region, even on high notes.
    src.buffer=buffer;src.loop=true;
    src.loopStart=.296;src.loopEnd=.296+22934/48000;
    src.connect(g);g.connect(this.master);
    // Carry the current pitch through the change of vowel. A crossfade
    // covers the consonant. Only an actual breath restarts the attack.
    let old;
    for(const note of this.voices){
      if(note.start<=t&&note.end>t+.014)old=note;
    }
    const join=old?Math.min(.121,length*.34,old.end-t):0;
    const from=old?pitchAt(old.pitch,old.glides,t-old.start):pitch;
    const curve=new Float32Array(Math.ceil(length*96)+1);
    for(let i=0;i<curve.length;i++){
      const time=i*length/(curve.length-1);
      const progress=join?Math.min(1,time/.108):1;
      const targetPitch=pitchAt(pitch,glides,time);
      const note=from+(targetPitch-from)*progress*progress*(3-2*progress);
      const vibrato=.075*Math.sin((time+t)*30.8)*clamp((time-.188)*2.7);
      const bend=(join?0:-.31*Math.exp(-time*37))+vibrato-.077*Math.exp((time-length)*21);
      curve[i]=2**((note+bend)/12);
    }
    src.playbackRate.setValueCurveAtTime(curve,t,length);
    const peak=(word==='bi'?.221:word==='ki'?.205:.236)*(interactive?1.06:1);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(peak,t+(join?join*.79:Math.min(.061,length*.18)));
    g.gain.linearRampToValueAtTime(.856*peak,t+length*.369);
    g.gain.linearRampToValueAtTime(.922*peak,t+length-Math.min(.196,length*.31));
    g.gain.linearRampToValueAtTime(0,t+length);
    for(const note of this.voices){
      if(note.end>t)this.fadeNote(note,t,note===old?join||.02:.017);
    }
    const layers=this.accompany(g,t,length,pitch,glides,harmony);
    const current={src,g,layers,start:t,end:t+length,word,pitch,glides,order,join};
    this.sung=current;
    this.voices.add(current);
    src.onended=()=>this.voices.delete(current);
    src.start(t,join?.059:0);src.stop(t+length+.012);
  }
  // Each toy drum is a single pitched membrane hit. Playback order belongs to
  // the live memory game. These are touch sound effects like pops and thumps.
  drum(i,level=1){
    const c=this.ctx;if(!c||this.pause)return;
    const now=c.currentTime,center=[164,241,358][i];
    for(const [ratio,decay,gain] of [[1,.211,.167],[1.56,.092,.063],[2.28,.074,.026]]){
      const tone=c.createOscillator(),amp=c.createGain();
      tone.frequency.setValueAtTime(center*ratio*1.72,now);
      tone.frequency.exponentialRampToValueAtTime(center*ratio,now+.041);
      amp.gain.setValueAtTime(.0001,now);
      amp.gain.exponentialRampToValueAtTime(gain*level,now+.005);
      amp.gain.exponentialRampToValueAtTime(.0001,now+decay);
      tone.connect(amp);amp.connect(this.master);tone.start();tone.stop(now+decay+.012);
    }
    this.puff(.11*level,1681+i*172,.071);
  }
  // Two short, softly warbling rings from a pretend handset.
  dial(answer){
    const c=this.ctx;if(!c||this.pause)return;
    const t=c.currentTime,base=answer?784:659;
    const gain=c.createGain();gain.connect(this.master);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.043,t+.016);
    gain.gain.exponentialRampToValueAtTime(.018,t+.125);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.241);
    for(const ratio of [1,1.036]){
      const o=c.createOscillator();o.connect(gain);
      o.frequency.setValueAtTime(base*ratio*.83,t);
      o.frequency.exponentialRampToValueAtTime(base*ratio,t+.037);
      o.frequency.exponentialRampToValueAtTime(base*ratio*1.024,t+.234);
      o.start(t);o.stop(t+.245);
    }
    this.ringer=gain;
  }
  hangUp(){
    if(this.wantedVoice==='phone')this.hush();
    if(this.ringer){
      const t=this.ctx.currentTime;
      this.ringer.gain.cancelAndHoldAtTime(t);
      this.ringer.gain.setTargetAtTime(0,t,.009);
      this.ringer=null;
    }
    // A soft two-part disconnect, followed by the handset settling.
    this.pop(1.69,.048,.118,true,.019);
    this.pop(1.189,.043,.09,true,.124);
    this.puff(.108,1790,.068,.216);
    this.puff(.065,631,.093,.239);
  }
  // Procedural UI and contact sounds have continuously variable energy and pitch.
  pop(pitch=1,vol=.09,duration=.092,down=false,delay=0){
    const c=this.ctx;if(!c||this.pause)return;
    const start=c.currentTime+delay;
    if(Math.abs(this.lastPop-start)<.032)return;
    this.lastPop=start;
    const osc=c.createOscillator(),g=c.createGain();
    osc.type='sine';osc.frequency.setValueAtTime((down?540:311)*pitch,start);
    osc.frequency.exponentialRampToValueAtTime((down?140:766)*pitch,start+duration*.74);
    g.gain.setValueAtTime(.0001,start);
    g.gain.exponentialRampToValueAtTime(vol,start+.006);
    g.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(g);g.connect(this.master);osc.start(start);osc.stop(start+duration+.01);
  }
  puff(power=.15,freq=1340,duration=.14,delay=0){
    const c=this.ctx;if(!c||this.pause)return;
    const start=c.currentTime+delay,g=c.createGain(),source=c.createBufferSource(),bp=c.createBiquadFilter();
    bp.type='bandpass';bp.frequency.value=freq;bp.Q.value=.75;
    source.buffer=this.noise;
    g.gain.setValueAtTime(.0001,start);g.gain.linearRampToValueAtTime(power,start+.016);
    g.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(bp);bp.connect(g);g.connect(this.master);source.start(start);source.stop(start+duration+.01);
  }
  laser(i=2,power=1){
    const c=this.ctx;if(!c||this.pause)return;
    const now=c.currentTime;
    const o=c.createOscillator(),gain=c.createGain();
    o.type='triangle';
    const direction=i%2===0;
    o.frequency.setValueAtTime(direction?1203+i*144:363+i*65,now);
    o.frequency.exponentialRampToValueAtTime(direction?191+i*21:1604+i*128,now+.186);
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(.088*power,now+.007);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.241);
    const pan=c.createStereoPanner();
    pan.pan.setValueAtTime((i-2)*.34,now);pan.pan.linearRampToValueAtTime(0,now+.202);
    o.connect(gain);gain.connect(pan);pan.connect(this.master);
    o.start(now);o.stop(now+.254);
  }
  sparkle(strength=1){
    const c=this.ctx;if(!c||this.pause||c.currentTime-(this.lastStar??-5)<.259)return;
    this.lastStar=c.currentTime;
    // Inharmonic glass resonances, all from one strike.
    const scale=rand(.923,1.116);
    for(const [freq,level,decay] of [[1512,.047,.42],[2390,.017,.319],[3641,.011,.207],[4683,.006,.178]]){
      const o=c.createOscillator(),g=c.createGain(),t=c.currentTime;
      o.frequency.value=freq*scale;
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level*strength,t+.004);
      g.gain.exponentialRampToValueAtTime(.0001,t+decay);o.connect(g);g.connect(this.master);
      o.start(t);o.stop(t+decay+.012);
    }
  }
  step(power=.5){
    this.foot=!this.foot;
    this.clip(this.foot?'patter':'step',(.174+.154*power)*(this.foot?1:.724),rand(1.02,1.244));
  }
  ball(power=.58){
    this.clip(power>.521?'bonk':'bounce',.137+.347*clamp(power),rand(.918,1.1));
    this.pop(1.071-.425*power,.063+.025*power,.093,true);
  }
  bubble(size=.3){
    this.clip(size>.269?'blip':'plip',.248,clamp(1.61-size*2,.741,1.48)*rand(.91,1.048));
  }
  thump(energy=1){
    if(energy>.27)this.clip('flump',.146*clamp(energy),rand(.976,1.15));
    this.pop(.72-1*clamp(energy)*.23,.155*clamp(energy,.19,1),.124,true);
    this.puff(.11*energy,514,.12);
  }
}
