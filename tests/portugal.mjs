import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'pt-PT',offline:true});
  page.setDefaultTimeout(45000);
  await fs.mkdir('check-results',{recursive:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
  await page.goto(pathToFileURL(resolve('build/test.html')).href);
  await page.waitForFunction(()=>window.__crest);
  assert.equal(await page.getAttribute('html','lang'),'pt-PT');
  assert.equal(await page.title(),'Crest · Bichinho de bolso');
  await page.tap('#fab');await page.tap('[data-do=settings]');
  assert.equal(await page.textContent('#dialogTitle'),'Definições');
  assert.equal(await page.textContent('#language option[value="pt-PT"]'),'Português (Portugal)');
  for(const [code,title] of [['nl','Instellingen'],['en','Settings'],['pt-PT','Definições']]){
    await page.selectOption('#language',code);
    assert.equal(await page.getAttribute('html','lang'),code);
    assert.equal(await page.textContent('#dialogTitle'),title);
  }
  await page.reload();await page.waitForFunction(()=>window.__crest);
  assert.equal(await page.evaluate(()=>__crest.game.memory.lang),'pt-PT');
  // Freeze only CSS transitions while measuring tile bounds.
  await page.addStyleTag({content:'* {animation:none!important;transition:none!important}'});
  for(const [width,height] of [[320,568],[360,740],[412,915]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>__crest.stage.w===w,width);
    for(const sheet of ['settings','phrases','help','profile','outfit','feed','play','tricks','dance','sing']){
      const issues=await page.evaluate(sheet=>{
        const {ui,game}=__crest;ui.close(false);ui.controls(true);
        if(['settings','phrases','help','profile'].includes(sheet))ui[sheet]();
        else{
          if(sheet==='dance')game.act('dance',{song:'drumset'});
          if(sheet==='sing')game.act('sing',{song:'groove'});
          ui.openTray(sheet);
        }
        const issues=[];
        const dialog=document.querySelector('#dialog');
        if(dialog.scrollWidth>dialog.clientWidth+1)issues.push([sheet,'scroll',dialog.scrollWidth,dialog.clientWidth]);
        const root=ui.page?dialog:document.querySelector('#tray');
        const rect=root.getBoundingClientRect();
        if(rect.left<0||rect.right>innerWidth+1||rect.bottom>innerHeight+1)issues.push([sheet,'bounds',rect.toJSON()]);
        for(const label of document.querySelectorAll('#choices .tile span,.collection li b,.collection li small')){
          if(!label.getClientRects().length)continue;
          const range=document.createRange();range.selectNodeContents(label);
          const box=range.getBoundingClientRect(),area=label.parentNode.getBoundingClientRect();
          if(box.left<area.left+1||box.right>area.right-1||box.bottom>area.bottom+.5)
            issues.push([sheet,label.textContent,area.width,box.width,box.bottom-area.bottom]);
        }
        return issues;
      },sheet);
      if(issues.length){errors.push([width,issues]);console.log(width,issues)}
      if(width===320||width===360&&['outfit','settings','dance','sing'].includes(sheet))
        await page.screenshot({path:'check-results/pt-'+width+'-'+sheet+'.png',scale:'css'});
      if(sheet==='phrases'){
        const words=await page.textContent('#content');
        assert.match(words,/Olá, amiguinho!/);assert.doesNotMatch(words,/Tenho saudades tuas/);
      }
      if(sheet==='help')assert.match(await page.textContent('#content'),/telemóvel/);
    }
    console.log('Checked menus, profile, phrases and help',width,height);
  }
  assert.deepEqual(errors,[]);
}finally {await browser.close()}
