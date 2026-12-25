import test from 'node:test';
import assert from 'node:assert/strict';
import {ScreenAwake} from '../src/awake.js';
import {normalize} from '../src/memory.js';
import {resolveLanguage,strings,guides} from '../src/lang.js';
import {phrases,pronounce} from '../src/chirp.js';
import {existsSync} from 'node:fs';

test('phone languages, region tags, manual selection and English default',()=>{
  for(const [language,expect] of [['pt-BR','pt-PT'],['pt-PT','pt-PT'],['pt','pt-PT'],['NL_be','nl'],['nl-NL','nl'],['en-US','en'],['zh-Hans','en'],['', 'en'],[null,'en']])
    assert.equal(resolveLanguage('auto',language),expect);
  for(const tag of ['pt','pt-PT']){
    assert.equal(resolveLanguage(tag,'nl-NL'),'pt-PT');
    assert.equal(normalize({lang:tag}).lang,'pt-PT');
  }
  assert.equal(strings.Settings[1],'Definições');
  assert.equal(strings['Can I live on your phone?'][1],'Posso viver no teu telemóvel?');
  assert.equal(normalize({lang:'xyz'}).lang,'auto');
  assert.equal(normalize({lang:'nl'}).lang,'nl');
  for(const [msg,s] of Object.entries(strings)){
    for(const text of s){
      assert.ok(text&&text.trim(),msg);
      assert.deepEqual(text.match(/\{\d\}/g),msg.match(/\{\d\}/g),msg);
    }
  }
  for(const entry of guides)assert.equal(entry.length,7);
});
test('all alien phrases resolve to local recordings and translated meanings',()=>{
  for(const [key,[,meaning]] of Object.entries(phrases)){
    const parts=pronounce(key,1);
    assert.ok(parts.length>=2);
    for(const p of parts){
      assert.ok(existsSync('public/sounds/'+p.name+'.mp3'));
      assert.ok(p.pitch>.65&&p.pitch<1.46);
    }
    assert.ok(strings[meaning],meaning);
    if(meaning.endsWith('?'))assert.equal(parts.at(-1).name,'pu');
    assert.notEqual(parts[0].pitch,pronounce(key,6)[0].pitch);
  }
});
function fake(){
  let wake;
  class Sentinel extends EventTarget{
    async release(){this.released=true;this.dispatchEvent(new Event('release'))}
  }
  const memory={awake:true},states=[],api={async request(type){assert.equal(type,'screen');return wake=new Sentinel()}};
  let visible=true;
  const awake=new ScreenAwake(memory,v=>states.push(v),api,()=>visible);
  return {awake,memory,states,api,setVisible:v=>visible=v,current:()=>wake,Sentinel};
}
test('visible phone requests, drops on hide, reacquires on return, and obeys the setting',async()=>{
  const {awake,memory,states,setVisible,current}=fake();
  await Promise.all([awake.request(),awake.request()]);
  const first=current();
  assert.equal(awake.status,'active');
  setVisible(false);await awake.request();assert.ok(first.released);assert.equal(awake.status,'paused');
  setVisible(true);await awake.request();assert.notEqual(first,current());assert.equal(awake.status,'active');
  await current().release();assert.equal(awake.status,'paused');
  await awake.request();memory.awake=false;await awake.request();
  assert.equal(awake.status,'off');assert.equal(awake.lock,null);
  assert.equal(states.filter(s=>s==='active').length,3);
});
test('a late wake lock grant is released after backgrounding, a denial is reported',async()=>{
  const {awake,api,Sentinel}=fake();
  let resolve;
  api.request=()=>new Promise(r=>resolve=r);
  const old=awake.request();awake.release();const late=new Sentinel();resolve(late);await old;
  assert.ok(late.released);assert.equal(awake.lock,null);
  api.request=async()=>{throw new Error('denied')};await awake.request();assert.equal(awake.status,'denied');
});
