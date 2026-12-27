import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:320,height:568},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1});
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  const result=await page.evaluate(()=>{
    const {game:g,scene:s}=__crest,pet=s.pet;
    g.inviting=g.showPaw=false;g.animator.nextBlink=1e5;
    const run=n=>{for(let j=0;j<n;j++)g.step(1/30)};
    const bounds=pet.camera;
    let frames=0,probes=0;
    for(const level of [0,6]){
      s.quality.level=level;s.fitLayers();
      for(const [who,hat,side] of [['bear','phones',-1],['duck','santa',1],['bunny','elf',-1],['bear','glasses',1]]){
        const holiday=['santa','elf'].includes(hat);
        Object.assign(g.memory,{bear:0,duck:0,bunny:0,[who]:4,
          hat:holiday?'plain':hat,festive:holiday?hat:'everyday',season:holiday?2026:0});
        for(const name of ['hideSweet','perchToy']){
          g.begin('idle');run(10);s.draw();
          if(pet.sweet?.visible||pet.friend?.visible)throw Error('lingering prop');
          g.begin(name,{side,auto:true});
          const sweet=name==='hideSweet';
          for(let k=0;k<153;k++){
            run(1);const p=g.pose;pet.pose(p);pet.root.updateWorldMatrix(true,true);
            const obj=sweet?pet.sweet:pet.friend;
            if(k<12)continue;
            const key=[name,hat,level,k].join('/');
            if(!obj?.visible||obj.children.length!==1)throw Error('missing or unbatched '+key);
            if(!sweet&&pet.friends.get(who)!==obj)throw Error('wrong toy '+key);
            if(sweet?pet.friend?.visible:pet.sweet?.visible)throw Error('second prop '+key);
            const mesh=obj.children[0],v=mesh.geometry.attributes.position,pt=pet.root.position.clone();
            for(let j=0;j<v.count;j+=3){
              pt.fromBufferAttribute(v,j).applyMatrix4(mesh.matrixWorld);
              if(!(pt.y<bounds.top&&pt.y>-.005&&Math.abs(pt.x)<bounds.right))throw Error('mesh clipped '+key);
              probes++;
            }
            if(k===35||k===75||k===134)s.draw();
            frames++;
          }
        }
        // Verify that the exact friend comes back for bedtime.
        g.begin('nap');run(130);s.draw();
        if(pet.friend!==pet.friends.get(who)||!pet.friend.visible||pet.sweet?.visible)
          throw Error('plush not restored after balancing');
      }
    }
    return {frames,probes,plushes:pet.friends.size};
  });
  assert.equal(result.plushes,3);assert.equal(result.frames,2256);
  assert.deepEqual(errors,[]);
  console.log('Offline phone, full and minimum detail',result);
}finally{await browser.close()}
