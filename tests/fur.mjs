import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {styles} from '../src/looks.js';
import {profiles} from '../src/quality.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:320,height:568},deviceScaleFactor:1});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-300))});
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>1;
    let seed=3814;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  const press=async selector=>{
    const {x,y,width,height}=await page.locator(selector).boundingBox();
    await page.touchscreen.tap(x+width/2,y+height/2);
  };
  const load=async()=>{
    await page.goto(pathToFileURL(resolve('build/test.html')).href);
    await page.waitForFunction(()=>window.__crest,null,{polling:100});
    await page.addStyleTag({content:'* {animation:none!important;transition:none!important}'});
    await press('#fab');await press('[data-do=outfit]');
  };
  await load();
  await press('[data-look=coat][data-choice=cloud]');
  for(const [w,h,language,group,label,style] of [
    [320,568,'nl','Vacht','Pluizig','fluffy'],[568,320,'pt-PT','Pelo','Curto','short'],
    [406,844,'en','Fur','Soft','soft'],[360,748,'pt-PT','Pelo','Fofo','fluffy']
  ]){
    await page.setViewportSize({width:w,height:h});
    await page.evaluate(lang=>{__crest.ui.setLanguage(lang);__crest.fit()},language);
    const options=page.getByRole('group',{name:group,exact:true});
    assert.equal(await options.getByRole('button').count(),3);
    const selector='[data-look=fur][data-choice='+style+']';
    await press(selector);
    assert.equal(await page.getAttribute(selector,'aria-label'),label);
    assert.equal(await options.getByRole('button',{name:label}).getAttribute('aria-pressed'),'true');
    assert.equal(await options.locator('[aria-pressed=true]').count(),1);
    const live=await page.evaluate(()=>{
      const {game:g,scene:s,stage}=__crest;
      for(let f=0;f<18;f++)g.step(1/60);
      s.draw();
      const bounds=b=>{
        const r=b.getBoundingClientRect();
        return r.left>=0&&r.right<=innerWidth&&r.top>stage.floor&&r.bottom<=innerHeight&&b.scrollWidth<=b.clientWidth;
      };
      return [g.memory.fur,s.pet.furStyle,g.memory.coat,[...document.querySelectorAll('.furOptions button')].every(bounds)];
    });
    assert.deepEqual(live,[style,style,'cloud',true]);
    await page.screenshot({path:'check-results/fur-'+language+'-'+w+'.png',scale:'css'});
  }
  await load();
  assert.equal(await page.getAttribute('[data-look=fur][aria-pressed=true]','data-choice'),'fluffy');
  assert.equal(await page.getAttribute('[data-look=coat][aria-pressed=true]','data-choice'),'cloud');
  await press('[data-look-tool=reset]');
  assert.equal(await page.getAttribute('[data-look=fur][aria-pressed=true]','data-choice'),'soft');
  assert.equal(await page.getAttribute('[data-look=coat][aria-pressed=true]','data-choice'),'lagoon');
  await press('#tray .dismiss');
  await page.setViewportSize({width:430,height:860});
  const montage=await page.evaluate(({styles,low})=>{
    const {game:g,scene:s,stage,fit,ui}=__crest,pet=s.pet;
    ui.controls(false);fit();
    const check=(flag,message)=>{if(!flag)throw Error(message)};
    s.lite=pet.lite=false;s.dpr=2.3;
    g.inviting=g.showPaw=false;g.animator.blink=-1;g.animator.nextBlink=1e6;
    g.sound.mouth=g.sound.songTime=()=>null;g.feelings.pick=()=>null;
    const run=n=>{for(let i=0;i<n;i++)g.step(1/60)};
    const shots=[['idle',38,'lagoon'],['wave',53,'apricot'],['dance',78,'wisteria','drumset'],['sing',62,'sprout','groove'],['idle',38,'lagoon',null,low]];
    const grid=document.createElement('canvas'),tile=378;
    grid.width=tile*3;grid.height=tile*shots.length;
    const output=grid.getContext('2d');
    const capture=document.createElement('canvas'),c=capture.getContext('2d',{willReadFrequently:true});
    capture.width=capture.height=384;
    const fur=[pet.fleece,...pet.socks,...pet.sleeves];
    const caches=fur.map(mesh=>mesh.geometry);
    for(const [row,[name,n,coat,song,level=0]] of shots.entries()){
      g.release();g.x=g.air=g.returnX=0;g.begin('idle');run(20);
      Object.assign(g.memory,{coat,hat:'plain',print:'beans',padColor:'rose'});
      g.begin(name,{song,side:-1});run(n);
      check(g.name===name,'lost '+name+' to '+g.name);
      g.fx.list=[];s.quality.level=level;s.fitLayers();
      let previous,pads=0,previousTriangles=-1;
      for(const [col,style] of styles.fur.entries()){
        g.memory.fur=style;s.draw();
        let triangles=0;
        for(const [i,m] of fur.entries()){
          check(m.geometry===caches[i],'recreated geometry');
          const count=m.geometry.drawRange.count;
          check(m.visible===(count>0)&&count<=m.geometry.attributes.position.count,'invalid draw range');
          check(m.material.uniforms.mid.value.equals(pet.skin.material.uniforms.mid.value),'wrong colour');
          triangles+=count/3;
        }
        check(triangles<=s.quality.settings.fibres,'over budget');
        check(level?triangles===0:triangles>previousTriangles,'density did not adapt');previousTriangles=triangles;
        for(const i of [0,1]){
          const arm=pet.arms[i],u=pet.sleeves[i].material.uniforms,sock=pet.socks[i],heel=pet.foot[i].children[0];
          check(sock.parent===heel&&sock.material.uniforms.heel===heel.material.uniforms.heel,'foot moved away from its fur');
          check(pet.sleeves[i].parent===arm&&u.startPaw.value===arm.a&&u.endPaw.value===arm.b&&
            u.bendPaw.value===arm.curve&&u.reference.value===arm.ref,'arm lost its fur');
          if(!level)check(u.radii.value.x===g.pose.arms[i].r0&&u.radii.value.y===g.pose.arms[i].r1,'wrong arm size');
        }
        if(name==='idle'){
          // World space at 100 px per unit. Count changes from the previous
          // style inside the forehead, each forearm and each foot in turn.
          c.clearRect(0,0,384,384);c.drawImage(pet.canvas,0,0,384,384);
          const pixels=c.getImageData(0,0,384,384).data;
          if(previous){
            for(const [x,y] of [[0,1.64],[-.54,.70],[.54,.70],[-.87,.24],[.87,.24]]){
              let changed=0;
              for(let i=192+x*100-20;i<192+x*100+20;i++)for(let j=346-y*100-18;j<346-y*100+18;j++){
                const k=(j*384+i)*4;
                if(Math.abs(pixels[k+1]-previous[k+1])>1)changed++;
              }
              check(changed>36,[name,style,level,x,y,changed]+' unchanged patch');
            }
          }
          let pink=0;
          for(let k=304*384*4;k<pixels.length;k+=4)
            if(pixels[k]>pixels[k+1]+58&&pixels[k]>156&&pixels[k+3]>230)pink++;
          check(pink>300&&pink>=pads*.96,'pad print obscured '+[style,pink,pads]);
          previous=pixels;pads=pink;
        }
        const src=level?pet.canvas:s.photo();
        const u=level?src.width/3.84:stage.u*src.width/innerWidth;
        const x=level?u*1.92:stage.px(g.shownX)*src.width/innerWidth;
        const y=level?u*(3.46-1.238):stage.py(g.pathY+1.238)*src.height/innerHeight;
        const r=(song==='drumset'?1.8:1.55)*u;
        output.fillStyle='#ffb6cc';output.fillRect(col*tile,row*tile,tile,tile);
        output.drawImage(src,x-r,y-r,2*r,2*r,col*tile,row*tile,tile,tile);
      }
    }
    return grid.toDataURL('image/png').split(',')[1];
  },{styles,low:profiles.length-1});
  await fs.writeFile('check-results/fur-comparison.png',Buffer.from(montage,'base64'));
  assert.deepEqual(errors,[]);
  console.log('Three coat lengths, localized touch controls, saved appearance, attachments and full/minimum-quality pixels passed.');
}finally {await browser.close()}
