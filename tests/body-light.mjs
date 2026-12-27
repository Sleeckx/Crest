import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {bodies} from '../src/looks.js';

// Compare two draws of the exact same rig and material. Move only the
// occluders out of reach to measure how much light the paws remove.
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1});
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-270))});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1});
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest,null,{polling:100});
  const result=await page.evaluate(coats=>{
    const {game:g,scene:s}=__crest,pet=s.pet;
    g.inviting=g.showPaw=false;g.animator.nextBlink=100;
    g.begin('idle');
    for(let i=0;i<53;i++)g.step(1/60);
    Object.assign(g.pose,{tilt:0,turn:0,pitch:0,gazeX:0,gazeY:0,hat:'frost'});
    Object.assign(g.memory,{hornColor:'honey',padColor:'vanilla',horns:'classic'});
    const grid=document.createElement('canvas'),out=grid.getContext('2d');
    grid.width=880;grid.height=3*242;
    out.fillStyle='#ffbbce';out.fillRect(0,0,grid.width,grid.height);
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{willReadFrequently:true});
    const rows=[];
    for(const [j,level] of [0,2,5].entries()){
      pet.resize(144,1.26,[1800,800,0][j],level);
      const n=canvas.width=canvas.height=pet.canvas.width,u=n/3.84;
      const render=()=>{
        pet.renderer.render(pet.scene,pet.camera);
        c.clearRect(0,0,n,n);c.drawImage(pet.canvas,0,0);
        return c.getImageData(0,0,n,n).data;
      };
      for(const [i,coat] of coats.entries()){
        g.memory.coat=coat;pet.pose(g.pose);
        const actual=render();
        if(i<4)out.drawImage(pet.canvas,.62*u,.824*u,2.6*u,2.86*u,220*i,242*j,220,242);
        for(const v of pet.materials.global.joints.value)v.z=40;
        const reference=render();
        const all=[],centre=[];
        for(let y=.32;y<1.005;y+=1/u)for(let x=-.84;x<.84;x+=1/u){
          const k=4*(Math.floor((3.46-y)*u)*n+Math.floor(n/2+x*u));
          const loss=[0,1,2].reduce((avg,d)=>avg+Math.max(0,reference[k+d]-actual[k+d]),0)/3;
          all.push(loss);
          if(Math.abs(x)<.062&&y>.44&&y<.812)centre.push(loss);
        }
        const mean=a=>+(a.reduce((n,x)=>n+x,0)/a.length).toFixed(2);
        all.sort((a,b)=>a-b);
        rows.push({coat,level,average:mean(all),centre:mean(centre),peak:+all[Math.floor(all.length*.995)].toFixed(2)});
      }
    }
    return {image:grid.toDataURL('image/png').split(',')[1],rows};
  },[...new Set(['honey','lagoon','apricot','cloud',...bodies])]);
  await fs.writeFile('check-results/body-light.png',Buffer.from(result.image,'base64'));
  assert.deepEqual(errors,[]);
  for(const row of result.rows){
    const report=JSON.stringify(row);
    // Some loss of light right at the paw keeps it grounded. A broad
    // strip between the paws must stay below 5% of the RGB range.
    assert.ok(row.centre<12&&row.average<8,report);
    assert.ok(row.peak>4&&row.peak<36,report);
  }
  console.log(result.rows.length,'coat and lighting combinations passed. Honey coat',result.rows.filter(r=>r.coat==='honey'));
}finally{await browser.close()}
