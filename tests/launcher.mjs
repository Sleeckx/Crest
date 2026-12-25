import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {build} from 'esbuild';
import sharp from 'sharp';
await fs.mkdir('check-results',{recursive:true});
await fs.mkdir('build/launcher',{recursive:true});
const code=`
  import {Puppet,neutral} from './src/puppet.js';
  const canvas=document.createElement('canvas'),pet=new Puppet(canvas);
  pet.resize(292,1);
  window.icon=(size,version)=>{
    const p=neutral();
    const extent=version===0?2.82:version===1?2.85:2.56;
    const center=version===0?1.203:version===1?1.277:1.324;
    const camera=pet.camera;
    camera.top=center+extent*.5;camera.bottom=center-extent*.5;camera.left=-extent*.5;camera.right=extent*.5;camera.updateProjectionMatrix();
    p.bodyY=.969;p.glint=1.267;p.open=1.106;p.mouth=.839;p.wide=1.126;p.blush=1.24;
    p.tilt=version===0?.092:-.076;p.pitch=-.027;p.gazeY=.059;p.turn=.033;
    if(version===0){p.hands=[[ -1.097,.137,.607],[.267,-.316,.926]];p.paws[0]=1}
    if(version===1){p.hands=[[-.29,-.306,.937],[.29,-.306,.937]]}
    if(version===2){p.hands=[[-.231,-.319,.931],[.25,-.342,.921]]}
    p.plumes=[.028,-.045,.055];
    pet.draw(p);
    const c=document.createElement('canvas'),ctx=c.getContext('2d');
    c.width=c.height=size;ctx.scale(size/1024,size/1024);
    let g=ctx.createLinearGradient(280,0,754,1024);g.addColorStop(0,'#ffb3cf');g.addColorStop(.59,'#ffccd1');g.addColorStop(1,'#fa739d');
    ctx.fillStyle=g;ctx.fillRect(0,0,1024,1024);
    g=ctx.createRadialGradient(490,560,26,510,550,496);
    g.addColorStop(0,'#fff1c4');g.addColorStop(.71,'#ffe9d68e');g.addColorStop(1,'#fff4d400');
    ctx.fillStyle=g;ctx.fillRect(0,0,1024,1024);
    function shine(x,y,r){
      ctx.save();ctx.translate(x,y);ctx.scale(r,r*1.25);
      ctx.beginPath();ctx.moveTo(0,-1);
      for(let i=0;i<4;i++){ctx.quadraticCurveTo(.13,-.13,1,0);ctx.rotate(Math.PI/2)}
      ctx.fillStyle='#fffcde';ctx.fill();ctx.restore();
    }
    const maskable=version===1;
    shine(maskable?261:165,326,34);shine(maskable?777:829,379,26);shine(818,216,17);
    const u=maskable?743:version===2?1011:917;
    const x=(1024-u)*.5,y=maskable?129:version===0?29:19;
    ctx.save();ctx.translate(512,y+u*(.5+center/extent));ctx.scale(1,.129);
    g=ctx.createRadialGradient(0,0,4,0,0,u*.437);
    g.addColorStop(0,'#74194688');g.addColorStop(1,'#90245300');
    ctx.fillStyle=g;ctx.fillRect(-512,-512,1024,1024);ctx.restore();
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(canvas,x,y,u,u);
    return c.toDataURL('image/png').split(',')[1];
  };
`;
const bundle=await build({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,format:'iife',write:false});
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage();await page.setContent('<!doctype html><body></body>');
 await page.addScriptTag({content:bundle.outputFiles[0].text});
 const sheet=[];
 for(const n of [0,1,2]){
   const bytes=Buffer.from(await page.evaluate(v=>window.icon(1024,v),n),'base64');
   const final=sharp(bytes).removeAlpha();
   await final.clone().resize(512).png({compressionLevel:9}).toFile('build/launcher/icon'+n+'.png');
   const tile=await final.clone().resize(240).png().toBuffer();
   sheet.push({input:tile,top:0,left:246*n});
   const mask=Buffer.from('<svg width="240" height="240"><circle cx="120" cy="120" r="120" fill="white"/></svg>');
   const round=await sharp(tile).ensureAlpha().composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
   sheet.push({input:round,top:246,left:n*246});
   sheet.push({input:await sharp(round).resize(56).png().toBuffer(),top:502,left:n*246+92});
 }
 await sharp({create:{width:732,height:570,channels:3,background:'#22374a'}}).composite(sheet).png().toFile('check-results/launcher.png');
}finally{await browser.close()}
