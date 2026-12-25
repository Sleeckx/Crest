import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const dir='build/pages/';
await mkdir(dir,{recursive:true});
const read=path=>readFile(path,'utf8');
const src=await read('dist/Crest.html');
const script=(await build({entryPoints:['pwa/install.js'],bundle:true,format:'iife',target:'chrome159',charset:'utf8',minify:true,write:false})).outputFiles[0].text;
const style=await read('pwa/install.css');
const revision=createHash('sha256').update(src).update(script).update(style).digest('hex').slice(0,20);
const hosted=[
  '<!-- crest:host -->',
  '<link rel="manifest" href="./manifest.webmanifest">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="application-name" content="Crest">',
  '<meta name="crest-release" content="'+revision+'">',
  '<style>'+style+'</style>',
  '<script>'+script+'</script>',
  '<!-- /crest:host -->'
].join('\n');
const html=src.replace('</head>',()=>hosted+'</head>');
assert.equal(html.replace(hosted,''),src);
assert(!src.includes('<!-- crest:host -->'));
await writeFile(dir+'index.html',html);
await writeFile(dir+'.nojekyll','');
await copyFile('pwa/update.html',dir+'update.html');
const manifest='manifest.webmanifest';
const assets=[manifest,...JSON.parse(await read('pwa/'+manifest)).icons.map(o=>o.src.replace(/^\.\//,''))];
for(const file of assets)await copyFile('pwa/'+file,dir+file);
const entries={};
for(const file of ['index.html',...assets]){
  entries[file]='sha256-'+createHash('sha256').update(await readFile(dir+file)).digest('base64');
}
const worker=(await read('pwa/sw.js')).replace('__APP_REVISION__',revision)
  .replace('__RELEASE_FILES__',JSON.stringify(entries,null,2));
const id=createHash('sha256').update(worker).digest('hex').slice(0,20);
await writeFile(dir+'sw.js',worker.replace('__BUILD_ID__',id));
console.log('Built installable site',dir,'release',id);
