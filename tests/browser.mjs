import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { startServer } from '../scripts/serve.mjs';
const require=createRequire(import.meta.url);
let chromium;
try { ({chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright')); }
catch { throw Error('Optional browser tests require Playwright. Install locally or set PLAYWRIGHT_MODULE to its existing path.'); }
const server=await startServer(0);
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
const failures=[],external=[];
page.on('pageerror',err=>failures.push(err.message));
page.on('request',req=>{if(/^https?:/.test(req.url())&&!req.url().startsWith(url+'/'))external.push(req.url())});
page.on('response',res=>{if(res.status()>=400)failures.push(res.status()+' '+res.url())});
try{
 await page.goto(url);await page.locator('#listing-title').waitFor();
 assert.equal(await page.locator('#listing-title').innerText(),'Field desk lamp');
 assert.equal(await page.locator('#inspector-title').innerText(),'Product is cut off');
 const original=await page.locator('.main-image img').getAttribute('src');
 await mkdir(new URL('../test-results/',import.meta.url),{recursive:true});
 await page.screenshot({path:new URL('../test-results/desktop.png',import.meta.url).pathname,fullPage:true});
 // Keyboard action enters a preview and focuses its heading.
 await page.getByRole('button',{name:'Preview example'}).focus();await page.keyboard.press('Enter');
 assert(await page.locator('#preview-title').isVisible());assert.equal(await page.locator('.compare figure').first().locator('img').getAttribute('src'),original);
 assert.equal(await page.evaluate(()=>document.activeElement?.id),'preview-title');
 await page.getByRole('button',{name:'Cancel preview'}).click();assert.equal(await page.locator('.main-image img').getAttribute('src'),original);
 await page.getByRole('button',{name:'Preview example'}).click();await page.getByRole('button',{name:'Confirm replacement'}).click();
 assert.equal(await page.locator('#inspector-title').innerText(),'Replacement confirmed');
 assert.match(await page.locator('.main-image img').getAttribute('src'),/fixed/);
 await page.getByRole('button',{name:'Undo replacement'}).click();assert.equal(await page.locator('.main-image img').getAttribute('src'),original);
 // Real local validation: a 1px image fails and no listing changes.
 const tiny=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aBrsAAAAASUVORK5CYII=','base64');
 await page.locator('#local-file').setInputFiles({name:'too-small.png',mimeType:'image/png',buffer:tiny});await page.locator('#file-error').waitFor();
 assert.match(await page.locator('#file-error').innerText(),/800 × 800|could not be opened/);
 assert.equal(await page.locator('.main-image img').getAttribute('src'),original);
 // Generate a synthetic local file, preview, confirm and then undo. No network upload.
 const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=900;c.height=900;const x=c.getContext('2d');x.fillStyle='#d5c6a9';x.fillRect(0,0,900,900);x.fillStyle='#375b42';x.fillRect(200,200,500,500);return c.toDataURL('image/png').split(',')[1]});
 await page.locator('#local-file').setInputFiles({name:'synthetic-fixture.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});await page.locator('#preview-title').waitFor();
 assert.match(await page.locator('.compare figure').last().locator('img').getAttribute('src'),/^blob:/);assert.match(await page.locator('.preview-info').innerText(),/content not evaluated/);
 await page.getByRole('button',{name:'Confirm replacement'}).click();assert.match(await page.locator('.main-image img').getAttribute('src'),/^blob:/);
 await page.getByRole('button',{name:'Undo replacement'}).click();assert.equal(await page.locator('.main-image img').getAttribute('src'),original);
 // Complete each sample issue; the queue empties and the original demo resets.
 for(let i=0;i<3;i++){await page.getByRole('button',{name:'Preview example'}).click();await page.getByRole('button',{name:'Confirm replacement'}).click();await page.getByRole('button',{name:'Review next issue'}).click()}
 assert(await page.getByRole('heading',{name:'No open guidance'}).isVisible());
 await page.getByRole('button',{name:'Reset demo'}).click();assert.equal(await page.locator('#inspector-title').innerText(),'Product is cut off');
 for(const [width,height] of [[1280,900],[834,1112],[390,844]]){
  await page.setViewportSize({width,height});
  const metrics=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,images:[...document.images].every(i=>i.complete&&i.naturalWidth>0)}));
  assert.equal(metrics.scroll,metrics.viewport,'No horizontal overflow at '+width);assert(metrics.images,'Every photo asset loaded at '+width);
  const layout=await page.evaluate(()=>{const box=s=>document.querySelector(s).getBoundingClientRect();return {rail:box('.listings').x,workspace:box('.workspace-panel').x,photo:box('.photo-display').x,inspector:box('.inspector').x,photoTop:box('.photo-display').y,inspectorTop:box('.inspector').y}});
  if(width===1280){ assert(layout.workspace>layout.rail,'Listing rail on left');assert(layout.inspector>layout.photo,'Inspector beside preview'); }
  else assert(layout.inspectorTop>layout.photoTop,'Inspector follows preview on narrower screens');
  if(width===390){
   const mobile=await page.evaluate(()=>({rows:[...document.querySelectorAll('.listing-row')].map(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,scroll:e.scrollWidth,client:e.clientWidth,font:getComputedStyle(e.querySelector('strong')).fontSize})),filters:[...document.querySelectorAll('.filter')].map(e=>e.getBoundingClientRect().height)}));
   assert(layout.photoTop<760,'Compact queue brings photo toward first viewport');assert.equal(mobile.rows.length,3);assert(mobile.rows.every(r=>r.width>=44&&r.height>=44&&r.scroll<=r.client&&r.font==='14px'));assert(mobile.filters.every(h=>h>=44));
  }
 }
 await page.screenshot({path:new URL('../test-results/mobile.png',import.meta.url).pathname,fullPage:true});
 assert.deepEqual(external,[],'No outbound network requests');assert.deepEqual(failures,[],'No browser or HTTP errors');
 console.log('PASS browser: keyboard preview, cancel, confirm, undo, local file error/retry, local preview, empty queue, reset, loaded images, no external requests, responsive 1280/834/390.');
}finally{await browser.close();await new Promise(ok=>server.close(ok))}
