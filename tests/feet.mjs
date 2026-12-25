import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:360,height:748},hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>errors.push(String(e.message).slice(0,340)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,470))});
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>1;
    let seed=3814;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.goto(pathToFileURL(resolve(process.env.FILE||'build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  await page.evaluate(()=>{
    const {game:g,ui}=__crest;g.inviting=false;g.showPaw=false;ui.controls(false);
    g.animator.nextBlink=1e6;
    Object.assign(g.memory,{coat:'apricot',print:'moon',padColor:'cloud',festive:'elf',season:2026});
    for(let i=0;i<130;i++)g.step(1/60);
  });
  const sequence=[
    ['sing',[0,.75,1.13,1.56,2,3.8,4.35,5.1,5.75,6.6,7.15,8.5]],
    ['techno',[.55,.76,1.12,1.5,2.2,3.39,4.1,5.2,6.23,7.1,10.17,13.6]],
    ['stretch',[.13,.37,1.46,2.87]],['spin',[.28,.52,.78,1.12]],
    ['cheer',[.1,.4,.65,1.93]],['sneeze',[.55,1.14,1.38,1.61]],
    ['skip',[.85,1.5,2,2.73]],['groove',[.85,1.5,2,2.73]],
    ['rock',[.73,2,4.56,6.2]],['drumset',[.6,.95,1.36,2.33]],
    ['nap',[.95,2,3.77,4.8]]
  ];
  for(const [name,times] of sequence){
    const singing=['sing','groove','skip'].includes(name);
    const action=singing?'sing':['techno','rock','drumset'].includes(name)?'dance':name;
    await page.evaluate(({action,name})=>{
      const {game:g}=__crest;
      if(name==='techno')Object.assign(g.memory,{coat:'lagoon',print:'beans',padColor:'rose',festive:'everyday',season:0});
      g.attend();g.begin(action,{song:name});
    },{name,action});
    let previous=0;
    const shots=[];
    for(const time of times){
      const frame=Math.round(time*60);
      const data=await page.evaluate(({delta,level})=>{
        const {game:g,scene:s}=__crest;
        for(let i=0;i<delta;i++)g.step(1/60);
        s.quality.level=level;s.fitLayers();s.draw();
        const canvas=level?s.glass:s.photo();
        const centers=g.pose.feet.map((foot,i)=>{
          const ft=s.pet.foot[i],world=ft.getWorldPosition(ft.position.clone());
          const {spin,footShape,near}=g.pose,size=1+.115*near;
          const cx=foot[0]*Math.cos(spin)+foot[2]*Math.sin(spin);
          const cy=foot[1];
          const matrix=ft.children[0].matrixWorld.elements;
          const rx=Math.hypot(matrix[0],matrix[4],matrix[8]);
          const ry=Math.hypot(matrix[1],matrix[5],matrix[9]);
          return Math.max(Math.abs(world.x-cx*size),Math.abs(world.y-cy*size),
            Math.abs(rx-footShape[i].xRadius*size),Math.abs(ry-footShape[i].height*size));
        });
        return {image:canvas.toDataURL('image/webp',.94).split(',')[1],centers,mode:g.name,clock:g.clock};
      },{delta:frame-previous,level:+process.env.LEVEL||0});
      assert.deepEqual(errors,[]);
      assert(data.centers.every(e=>e<.00001),'foot mesh diverged from rig');
      assert.equal(data.mode,action,name+' at '+time+'s was '+data.mode+' clock '+data.clock);
      previous=frame;
      const img=sharp(Buffer.from(data.image,'base64'));
      const input=await (process.env.LEVEL?img.resize(320,320):img.resize(360,748).extract({left:20,top:232,width:320,height:320})).png().toBuffer();
      shots.push({input,top:Math.floor(shots.length/4)*320,left:(shots.length%4)*320});
    }
    await sharp({create:{width:1280,height:320*Math.ceil(times.length/4),channels:3,background:'#ffd9ec'}})
      .composite(shots).png().toFile('check-results/'+(process.env.TAG||'feet')+'-'+name+'.png');
    console.log(name,times.length,'poses verified');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
