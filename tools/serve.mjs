import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const port=Number(process.env.PORT||3000);
createServer(async(req,res)=>{
  const path=(req.url||'/').split('?')[0];
  const headers={'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
  try{
    if(!['/','/index.html','/Crest.html','/favicon.ico'].includes(path)) throw Error('missing');
    if(path==='/favicon.ico')return res.writeHead(204).end();
    const html=await readFile(new URL('../dist/index.html',import.meta.url));
    res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8','Content-Length':html.length});
    res.end(req.method==='HEAD'?undefined:html);
  } catch {res.writeHead(404,headers).end('Nothing here');}
}).listen(port,'0.0.0.0',()=>console.log('Crest running on port',port));
