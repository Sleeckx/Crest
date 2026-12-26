import test from 'node:test';
import assert from 'node:assert/strict';
import {guitarChart,guitarPhrase,guitarPick} from '../src/guitar.js';
import {guitarTarget} from '../src/jam.js';
import {guitarTag} from './guitar-fixture.mjs';

// Synthetic events exercise both kinds of stroke and an odd loop length.
const score={v:1,title:'Studio',bpm:120,beats:16,lead:8,
  hits:[[0,1],[1,8],[2,6],[4,9],[7,4],[32,9],[63,6]]};
const tag=extra=>guitarTag({...score,...extra});

test('the offline guitar reader accepts only complete, bounded and ordered charts',()=>{
  const song=guitarChart(tag());
  for(const key in score)if(key!=='v')assert.deepEqual(song[key],score[key]);
  for(const change of [{picks:[]},{picks:'abc'},{picks:score.hits.map(()=>-1)},{picks:score.hits.map(()=>1.5)},
    {v:2},{beats:0},{beats:180},{lead:16},{bpm:-1},{title:'<img>'},
    {hits:[]},{hits:[[0,2],[0,2]]},{hits:[[1,0]]},{hits:[[0,1],[64,2]]},
    {hits:[[0,1],[2,1.5]]},{hits:[[0,-1]]},{hits:[[0,1],[2,3],[1,7]]}]){
    assert.equal(guitarChart(tag(change)),null);
  }
  const bytes=tag();
  for(let n=0;n<bytes.length;n++)assert.equal(guitarChart(bytes.subarray(0,n)),null);
  for(const offset of [0,3,6,9,10,14,20,33]){
    const bad=Buffer.from(bytes);bad[offset]=255;
    assert.equal(guitarChart(bad),null);
  }
});

test('a strum uses the isolated pick at the contact time across a loop seam',()=>{
  const picks=score.hits.map((_,i)=>7-i);
  const chart=guitarChart(tag({picks}));
  for(let n=0;n<3;n++)for(const [i,[at]] of chart.hits.entries()){
    const b=n*chart.beats+at/4;
    assert.equal(guitarPick(chart,b),picks[i]);
    if(b)assert.equal(guitarPick(chart,b-.001),picks.at(i-1));
  }
});

test('the pick crosses at every attack and alternates cleanly even across an odd loop seam',()=>{
  const chart=guitarChart(tag());
  let previous=0;
  for(let loop=0;loop<4;loop++){
    for(const [tick] of score.hits){
      const beat=loop*score.beats+tick/4;
      const a=guitarTarget(beat,null,chart),b=guitarTarget(beat+.001,null,chart);
      assert.ok(Math.abs(a.stroke)<1e-8);
      assert.ok(a.fret>.7&&a.fret<1.46);
      const sign=Math.sign(b.stroke);
      if(previous)assert.equal(sign,-previous);
      previous=sign;
      if(beat){
        const before=guitarTarget(beat-1e-6,null,chart);
        assert.ok(Math.abs(before.fret-a.fret)<1e-5);
        assert.ok(Math.abs(before.angle-a.angle)<1e-5);
        assert.ok(Math.abs(before.stroke-a.stroke)<1e-5);
      }
    }
  }
  assert.ok(guitarPhrase(0,chart).fret>guitarPhrase(.25,chart).fret);
  assert.ok(guitarPhrase(score.lead+1.6,chart).solo>.99);
});

test('the fretting paw glides across rapid position changes without jumping',()=>{
  const chart=guitarChart(tag({hits:[[0,1],[1,8],[2,5],[3,9],[4,6],[5,10],[6,7]]}));
  const hz=60;
  let previous=guitarPhrase(0,chart);
  for(let n=1;n<hz*2;n++){
    const current=guitarPhrase(n*chart.bpm/(60*hz),chart);
    assert.ok(Math.abs(current.fret-previous.fret)<.069);
    previous=current;
  }
});
