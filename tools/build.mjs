import {build} from 'esbuild';
import {mkdir,readFile,writeFile,readdir,copyFile,watch} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const text = path => readFile(path,'utf8');
const data = async (path,type) => 'data:'+type+';base64,'+(await readFile(path)).toString('base64');
const out = 'dist';
await mkdir(out,{recursive:true});

async function bundle(){
  const sounds = {}, art = {};
  for(const entry of await readdir('public/sounds')) {
    if(entry.endsWith('.mp3')) sounds[entry.slice(0,-4)]=await data('public/sounds/'+entry,'audio/mpeg');
  }
  for(const entry of await readdir('public')) {
    // The wardrobe previews now use the live model.
    if(entry.endsWith('.webp')&&!entry.startsWith('wear-')) art[entry.slice(0,-5)]=await data('public/'+entry,'image/webp');
  }
  // No camera code runs on startup. The face detector is a private worker
  // with its own small WebAssembly kernel, bundled for offline use.
  const worker=await build({
    entryPoints:['src/face-worker.js'],bundle:true,format:'iife',target:'chrome159',
    minify:true,write:false,legalComments:'none',
    define:{__YUNET__:JSON.stringify((await readFile('public/yunet.wasm')).toString('base64'))}
  });
  // An all-local document also works from file:// and inside the Android WebView.
  const js = (await build({
    entryPoints:['src/index.js'], bundle:true,format:'iife',target:'chrome159',
    minify:true,write:false,charset:'utf8',legalComments:'none',
    define:{__TEST__:String(process.argv.includes('--test')),__CLIPS__:JSON.stringify(sounds),__ART__:JSON.stringify(art),__FACE_WORKER__:JSON.stringify(worker.outputFiles[0].text)}
  })).outputFiles[0].text;
  const fontBase = 'node_modules/@fontsource-variable/fredoka/';
  const font = await data(fontBase+'files/fredoka-latin-wght-normal.woff2','font/woff2');
  const css = (await text('src/style.css')).replace('FREDOKA_FILE',font)+'\n'+await text('src/selfie.css')+'\n'+await text('src/together.css');
  const licenses=await Promise.all(['three','peerjs','peerjs-js-binarypack','@msgpack/msgpack','eventemitter3','sdp','webrtc-adapter','jsqr']
    .map(async name=>name+'\n'+await text('node_modules/'+name+'/LICENSE'+(name==='webrtc-adapter'?'.md':''))));
  const qrNotice='qrcode-generator\nCopyright (c) 2009 Kazuhiko Arase\n'+licenses[1].slice(licenses[1].indexOf('(The MIT License)'));
  const notices = [...licenses,qrNotice,await text(fontBase+'LICENSE'),'YuNet face detector\n'+await text('tools/vision/LICENSE')].join('\n\n');
  const html = (await text('src/index.html'))
    .replace('/* STYLE */',()=>css)
    .replace('/* GAME */',()=>js.replace(/<\/script/gi,'<\\/script'))
    .replace('<!-- LICENSES -->',()=>'<!--\n'+notices.replaceAll('--','- -')+'\n-->');
  if(process.argv.includes('--test')) {
    await mkdir('build',{recursive:true});
    await writeFile('build/test.html',html);
    return;
  }
  await writeFile(out+'/Crest.html',html);
  await copyFile(out+'/Crest.html',out+'/index.html');
  console.log('Built Crest.html ('+Math.round(Buffer.byteLength(html)/1024)+' KiB)');
}

await bundle();
if(process.argv.includes('--watch')) {
  await import('./serve.mjs');
  let timer;
  for await (const event of watch(resolve('src'),{recursive:true})) {
    clearTimeout(timer);
    timer=setTimeout(()=>bundle().catch(console.error),90);
  }
}
