import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {appearance,styles,labels,portraitKey,original} from '../src/looks.js';
import {normalize} from '../src/memory.js';
import {strings} from '../src/lang.js';
import {profiles} from '../src/quality.js';
import {down,bodyPoint} from '../src/geometry.js';
import {bellyX,bellyZ} from '../src/feet.js';
import {materials} from '../src/materials.js';
import {coatBudget,maximumFibres} from '../src/fur.js';

test('old and invalid coats get the soft default without changing the rest of the look',()=>{
  const worn={...original,coat:'honey',horns:'buds',print:'daisy',padColor:'ocean'};
  assert.equal(original.fur,'soft');
  for(const fur of [undefined,null,{},2,true,'','__proto__','Fluffy',['short']]){
    const m=normalize({...worn,fur,stars:63,hat:'bow'});
    assert.deepEqual(appearance(m),worn);
    assert.equal(m.stars,63);assert.equal(m.hat,'bow');
  }
});
test('all body colours remember fur independently of the pad colour and invalidate the portrait',()=>{
  const keys=new Set();
  for(const coat of styles.coat)for(const fur of styles.fur){
    const look={...original,coat,fur,print:'heart',padColor:'rose'};
    const saved=normalize(JSON.parse(JSON.stringify(look)));
    assert.deepEqual(appearance(saved),look);
    const key=portraitKey(saved);
    assert.ok(!keys.has(key));keys.add(key);
  }
  assert.equal(keys.size,30);
});
test('the three lengths and their group have distinct English, Dutch and European Portuguese names',()=>{
  for(const [index,list] of [['Fur','Short','Soft','Fluffy'],['Vacht','Kort','Zacht','Pluizig'],['Pelo','Curto','Macio','Fofo']].entries()){
    const words=['Fur',...styles.fur.map(f=>labels[f])];
    assert.deepEqual(index?words.map(w=>strings[w][index-1]):words,list);
  }
});
test('the body and all four limbs share one adaptive budget, including in software and photo modes',()=>{
  assert.equal(profiles[0].fibres,maximumFibres);
  assert.deepEqual(coatBudget('unknown'),coatBudget('soft'));
  for(const count of [...profiles.map(p=>p.fibres),1850,Infinity]){
    let height=0,density=-1;
    for(const style of styles.fur){
      const {pile,body,limb}=coatBudget(style,count);
      assert.ok(pile>height);height=pile;
      assert.equal(pile,coatBudget(style).pile);
      assert.ok(Number.isInteger(body)&&Number.isInteger(limb));
      assert.ok(body+4*limb<=Math.min(maximumFibres,count));
      assert.ok(body<=coatBudget('fluffy').body&&limb<=coatBudget('fluffy').limb);
      if(count===0)assert.equal(body+limb,0);
      else {
        assert.ok(body>limb&&limb>0);
        assert.ok(body+4*limb>density);
        density=body+4*limb;
      }
    }
  }
});

for(const part of ['body','arm','foot']){
  test(part+' fibres have recessed roots, outward normals and fixed placement when changing density',()=>{
    const size=280,buffers=down(size,part).attributes;
    const {position:p,normal:n,uv,section}=buffers;
    assert.equal(p.count,3*size);
    const sample=down(38,part).attributes;
    for(const [name,attribute] of Object.entries(sample)){
      assert.deepEqual(buffers[name].array.subarray(0,attribute.array.length),attribute.array);
    }
    const ends=new Set();
    for(let i=0;i<p.count;i+=3){
      const normal=new Vector3().fromBufferAttribute(n,i);
      const root=new Vector3().fromBufferAttribute(p,i).lerp(new Vector3().fromBufferAttribute(p,i+1),.5);
      const tip=new Vector3().fromBufferAttribute(p,i+2);
      const depth=tip.clone().sub(root).dot(normal);
      assert.ok(Math.abs(normal.length()-1)<1e-6);
      assert.ok(depth>0&&depth<.012);
      assert.ok(uv.getY(i)===0&&uv.getY(i+1)===0&&uv.getY(i+2)>.98);
      assert.equal(uv.getX(i),uv.getX(i+2));
      root.addScaledVector(normal,depth);
      if(part==='body'){
        const expected=bodyPoint(Math.atan2(root.x/bellyX,root.z/bellyZ),root.y);
        assert.ok(expected.distanceTo(root)<1e-6&&root.dot(normal)>0);
      }else assert.ok(root.distanceTo(normal)<1e-6);
      if(part==='arm'){
        const t=section.getX(i);
        assert.ok(t>=0&&t<=1);assert.equal(section.getX(i+1),t);assert.equal(section.getX(i+2),t);
        if(t===0||t===1){
          ends.add(t);assert.equal(Math.sign(normal.y),t===0?-1:1);
        }else assert.equal(normal.y,0);
      }else assert.equal(section,undefined);
    }
    if(part==='arm')assert.equal(ends.size,2);
  });
}
test('both lighting paths use the same material colours for the body, feet, arms and fur, leaving pads independent',()=>{
  const {toy,tint,dress,detail,global}=materials();
  const body=['BODY','BODY FLAKE','LIMB','LIMB FOOT','LIMB FOOT FLAKE','LIMB SLEEVE FLAKE'].map(kind=>tint('coat',toy('lagoon',kind)));
  const pad=tint('padColor',toy('rose','PAD'));
  for(const low of [false,true,false]){
    detail(low);
    const shades=new Set();
    for(const coat of styles.coat){
      dress({...original,coat});
      for(const m of body){
        for(const key of ['low','mid','high','shine'])assert.equal(m.uniforms[key].value,body[0].uniforms[key].value);
        assert.equal(m.uniforms.pile,global.pile);
        assert.notEqual(m.uniforms.mid.value,pad.uniforms.mid.value);
      }
      shades.add(body[0].uniforms.mid.value.toArray().join(','));
    }
    assert.equal(shades.size,styles.coat.length);
  }
});
