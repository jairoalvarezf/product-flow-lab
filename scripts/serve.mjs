import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
export async function startServer(port=8000){
 const root=resolve(dist);
 const s=createServer(async(req,res)=>{
  try{
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
   const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   const p=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
   if(!p.startsWith(root+sep)||!TYPES[extname(p)]||!(await stat(p)).isFile())throw Error('Not found');
   const data=await readFile(p);
   res.writeHead(200,{'Content-Type':TYPES[extname(p)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   res.end(req.method==='HEAD'?undefined:data);
  }catch{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Not found')}
 });
 await new Promise((ok,fail)=>{s.once('error',fail);s.listen(port,'127.0.0.1',ok)});
 return s;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const s=await startServer(Number(process.env.PORT)||8000);
 console.log('Photo Desk: http://127.0.0.1:'+s.address().port);
}
