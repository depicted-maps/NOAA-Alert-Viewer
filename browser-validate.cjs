// Chromium integration tests using the actual saved CAP snapshot and the full inventory.
// This does not send 388 requests to NWS. In production each iframe fetches the live API.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const registry=require('../gauge-registry.json'),feed=require('./active-flood-snapshot.json'),sample=require('./westerly-supplied-alert.json'),snapshot=require('./snapshot.json'),M=require('../matcher.js');
const now=Date.parse(snapshot.retrievedUtc),analysis=M.inspectFeed(feed.features,registry,now);
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html','.js':'text/javascript','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'text/plain'});fs.createReadStream(file).pipe(res);
});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const respond=(route,data)=>route.fulfill({status:200,contentType:'application/geo+json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
  let done=0;const records=new Map(),errors=[];
  async function worker(index){
   const context=await browser.newContext({viewport:{width:360,height:180}});
   const page=await context.newPage();
   await page.clock.install({time:new Date(now)});
   await page.route('https://api.weather.gov/**',route=>respond(route,feed));
   let pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));
   for(let i=index;i<registry.stations.length;i+=8){
    const g=registry.stations[i],want=M.resultFor(g,analysis,now);
    try{
     pageErrors=[];await page.goto(base+'/'+new URL(g.inventoryUrl).search,{waitUntil:'domcontentloaded',timeout:15000});
     await page.waitForFunction(()=>!document.querySelector('#status').textContent.includes('Checking NOAA'),{timeout:15000});
     const status=await page.locator('#status').textContent(),count=await page.locator('.event').count();
     assert.equal(count,want.active.length);
     assert.ok(want.state==='active'?status.includes('verified active'):want.state==='unmapped'?status.includes('No official NOAA forecast-point link'):status.includes('No matching active'));
     assert.equal(pageErrors.length,0);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     records.set(g.id,{id:g.id,result:'PASS',renderedWarnings:count,status});
    }catch(e){records.set(g.id,{id:g.id,result:'FAIL',error:String(e)});errors.push(g.id+' '+String(e));}
    if(++done%50===0)console.log('Chromium gauge URLs',done,'/ 388');
   }
   await context.close();
  }
  await Promise.all(Array.from({length:8},(_,i)=>worker(i)));
  // Browser lifecycle: actual supplied alert survives a simulated Eastern midnight.
  const context=await browser.newContext({viewport:{width:360,height:180}}),page=await context.newPage();
  const midnight=Date.parse('2026-12-25T23:59:30-05:00');await page.clock.install({time:new Date(midnight)});
  let mode='active',hits=0;
  await page.route('https://api.weather.gov/**',route=>{
    hits++;
    if(mode==='fail')return route.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'unavailable'});
    if(mode==='malformed')return respond(route,{type:'FeatureCollection',error:'bad response'});
    if(mode==='paged'&&!route.request().url().includes('cursor='))return respond(route,{type:'FeatureCollection',features:[sample],pagination:{next:'https://api.weather.gov/alerts?cursor=bad'}});
    if(mode==='paged')return route.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'unavailable'});
    return respond(route,{type:'FeatureCollection',features:[sample]});
  });
  await page.goto(base+'/?gauge=NWSWSTR1');await page.locator('.event').waitFor();
  await page.locator('.event').first().click();assert.match(await page.locator('#detail-content').textContent(),/Westerly/);
  assert.match(await page.locator('#detail-content').textContent(),/not specified by NWS/);
  await page.clock.fastForward(61000);await page.waitForFunction(()=>document.querySelector('#clock').textContent.includes('Dec 26'));await page.locator('.event').waitFor();
  assert.equal(await page.locator('.event').count(),1);
  mode='fail';await page.clock.fastForward(61000);await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('unavailable'));
  assert.equal(await page.locator('.event').count(),0);assert.equal(await page.locator('#details').isVisible(),false);
  mode='active';await page.clock.fastForward(61000);await page.locator('.event').waitFor();assert.equal(await page.locator('.event').count(),1);
  mode='malformed';await page.clock.fastForward(61000);await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('unavailable'));assert.equal(await page.locator('.event').count(),0);
  mode='paged';await page.clock.fastForward(61000);await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('unavailable'));assert.equal(await page.locator('.event').count(),0);
  await context.close();
  const report={total:records.size,passed:[...records.values()].filter(x=>x.result==='PASS').length,failed:errors,tests:['actual saved NWS CAP snapshot in every existing gauge URL','360px wide layout','actual Westerly alert across simulated Eastern midnight','HTTP 503 hides old warning and details','successful retrieval recovers warning','malformed response does not become no warnings','incomplete pagination does not become no warnings'],rows:registry.stations.map(g=>records.get(g.id))};
  fs.writeFileSync(path.join(__dirname,'browser-validation.json'),JSON.stringify(report,null,2));
  console.log('Browser integration',report.passed,'of',report.total,'; failures',errors);
  if(errors.length)process.exitCode=1;
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
