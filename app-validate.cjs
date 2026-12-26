// Full app.js with controlled time, DOM and fetch. No live emergency claims.
// Run: node app-validate.cjs. Reports are optional, historical files unchanged by default.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const M=require('./matcher.js'),registry=require('./gauge-registry.json'),feed=require('./active-flood-snapshot.json'),snapshot=require('./snapshot.json'),sample=require('./westerly-supplied-alert.json'),layout=require('./alert-layout-fixtures.json');
const code=fs.readFileSync(path.join(__dirname,'app.js'),'utf8'),now=Date.parse(snapshot.retrievedUtc),analysis=M.inspectFeed(feed.features,registry,now);
const fc=features=>({type:'FeatureCollection',features});
const layoutNow=Date.parse(layout.retrievedUtc);
function statement(lid='WSTR1',changes={}){
 const id='urn:oid:TEST-STATEMENT-'+lid;
 return {type:'Feature',geometry:null,properties:{id,'@id':'https://api.weather.gov/alerts/'+id,event:'Flood Statement',status:'Actual',messageType:'Alert',sent:new Date(layoutNow-600000).toISOString(),expires:new Date(layoutNow+10800000).toISOString(),onset:new Date(layoutNow-600000).toISOString(),ends:null,description:'* WHERE...'+registry.points.find(p=>p.lid===lid).name+'.\n\n* IMPACTS...Synthetic fixture only.',geocode:{UGC:['RIC009']},parameters:{NWSLI:[lid],AWIPSidentifier:['FLSBOX']},...changes}};
}
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this._text='';this.style={};this.attributes={};this.listeners={};this.hidden=false;}
 set textContent(v){this._text=String(v);this.children=[];}
 get textContent(){return this._text+this.children.map(x=>typeof x==='string'?x:x.textContent).join('');}
 append(...els){this.children.push(...els);}
 replaceChildren(...els){this._text='';this.children=els;}
 setAttribute(k,v){this.attributes[k]=String(v);}
 addEventListener(k,fn){this.listeners[k]=fn;}
 click(){this.listeners.click?.();}
}
async function start(query,t=now,initial='live',nameMode='registry'){
 let current=t,mode=initial,calls=0,nameCalls=0;const intervals=[],ids=new Map(),requests=[];
 const document={getElementById:id=>{if(!ids.has(id))ids.set(id,new Element(id));return ids.get(id);},createElement:tag=>new Element(tag),createTextNode:v=>String(v),addEventListener(){}};
 const selected=M.resolveGauge(new URLSearchParams(query).get('gauge'),registry);
 document.getElementById('details').hidden=true;
 const history={state:null,replaceState(s){this.state=s}};
 class ControlledDate extends Date{constructor(...args){super(...(args.length?args:[current]));}static now(){return current;}}
 const json=data=>({ok:true,json:async()=>data});
 const fetch=async(raw)=>{
  const url=new URL(raw);requests.push(url.href);
  if(url.pathname.endsWith('gauge-registry.json'))return json(registry);
  if(url.hostname==='services5.arcgis.com'){
   nameCalls++;assert.equal(url.searchParams.get('where'),"stationid = '"+selected.id+"'");
   assert.equal(url.searchParams.get('outFields'),'stationid,Public_Name');
   if(nameMode==='fail')return {ok:false,status:503};
   if(nameMode==='wrong')return json({features:[{attributes:{stationid:'OTHER',Public_Name:'Wrong gauge'}}]});
   const value=nameMode==='custom'?'Pawcatuck River at Westerly, Rhode Island':nameMode==='blank'?' ':selected.publicName;
   const attributes={stationid:selected.id,Public_Name:value};
   return json({features:nameMode==='duplicate'?[{attributes},{attributes}]:[{attributes}]});
  }
  calls++;
  const event=url.searchParams.get('event');
  if(mode==='fail')return {ok:false,status:503};
  if(mode==='malformed')return json({error:'invalid'});
  if(mode==='partial'&&!url.searchParams.has('cursor'))return json({...fc([sample]),pagination:{next:'https://api.weather.gov/alerts?cursor=bad'}});
  if(mode==='partial')return {ok:false,status:503};
  if(event==='Flood Statement'){
   if(mode==='statement-fail')return {ok:false,status:503};
   if(mode==='layout')return json(fc([statement(),statement('HOPR1'),statement('WSTR1',{id:'urn:oid:TEST-CONTINUATION','@id':'https://api.weather.gov/alerts/urn:oid:TEST-CONTINUATION',parameters:{NWSLI:['WSTR1'],VTEC:['/O.CON.KBOX.FL.W.0022.000000T0000Z-000000T0000Z/']}})]));
   return json(fc([]));
  }
  if(event==='Flood Watch')return json(fc(['layout','statement-fail'].includes(mode)&&selected?.lid==='WSTR1'?[layout.watch]:[]));
  return json(mode==='sample'?fc([sample]):['layout','statement-fail'].includes(mode)?fc([layout.warning]):feed);
 };
 const context=vm.createContext({window:{GaugeAlerts:M},location:{search:query,href:'https://depicted-maps.github.io/NOAA-Alert-Viewer/'+query},document,history,URL,URLSearchParams,Date:ControlledDate,Intl,AbortController,fetch,setInterval:(fn,ms)=>{intervals.push({fn,ms});},setTimeout:()=>0,clearTimeout:()=>{}});
 vm.runInContext(code,context,{filename:'app.js'});for(let i=0;i<15;i++)await new Promise(resolve=>setImmediate(resolve));
 const get=id=>document.getElementById(id);
 return {get,events:()=>get('events').children,status:()=>get('status').textContent,requests:()=>calls,nameRequests:()=>nameCalls,intervals,requestsList:requests,
   advance:async(t,m,n)=>{current=t;if(m)mode=m;if(n)nameMode=n;for(const timer of intervals)await timer.fn();for(let i=0;i<15;i++)await new Promise(r=>setImmediate(r));}};
}
const content=e=>e.children[0].children;
const labels=app=>app.events().map(e=>content(e)[0].textContent);
const rows=e=>content(e)[1].children.map(row=>row.children.map(c=>c.textContent));
(async()=>{
 let passed=0;const reportRows=[];
 for(const g of registry.stations){
  const want=M.resultFor(g,analysis,now),app=await start(new URL(g.inventoryUrl).search);
  assert.equal(app.events().length,want.active.length,g.id);
  assert.equal(app.get('title').textContent,g.publicName?.trim()||registry.points.find(p=>p.lid===g.lid)?.name||g.name.replace(/^(?:NOAA|USGS)\s*-\s*/i,''),g.id);
  assert.equal(app.nameRequests(),1,g.id);
  assert.ok(want.state==='active'?!app.status():want.state==='unmapped'?app.status().includes('No official NOAA forecast-point link'):app.status().includes('No matching active'),g.id);
  if(g.mapping==='verified')assert.equal(app.requests(),3,g.id);else assert.equal(app.requests(),0,g.id);
  if(want.active.length){const dot=app.get('track').children.find(x=>x.className==='dot');dot.click();assert.equal(app.get('details').hidden,false);assert.ok(app.get('detail-content').textContent.includes((want.active[0].a.where||g.name).replace(/\s+/g,' ').replace(/\.$/,'')),g.id);}
  reportRows.push({stationId:g.id,result:'PASS',renderedAlerts:app.events().length,status:app.status()});passed++;
 }
 const app=await start('?gauge=NWSWSTR1',layoutNow,'layout','custom');
 assert.deepEqual(labels(app),['Flood Warning','Flood Watch','Flood Statement']);
 assert.equal(app.get('title').textContent,'Pawcatuck River at Westerly, Rhode Island');
 assert.deepEqual(rows(app.events()[0]),[['Issued','Saturday','6:17 AM EST','December 26, 2026']]);
 assert.deepEqual(rows(app.events()[1]),[['Begins','Monday','7:00 AM EST','December 28, 2026'],['Issued','Saturday','6:52 AM EST','December 26, 2026']]);
 assert.equal(app.events()[0].href,layout.warning.properties['@id']);
 assert.equal(app.events()[1].href,layout.watch.properties['@id']);
 assert.ok(app.events()[2].href.endsWith('TEST-STATEMENT-WSTR1'));
 for(const e of app.events()){
  assert.equal(content(e).length,3);
  assert.equal(content(e)[2].textContent,'View Details');
  const img=content(e)[0].children[0];assert.equal(img.src,'assets/warning-triangle.png');assert.equal(img.width,20);assert.equal(img.height,20);
 }
 assert.equal(app.get('source').children[0].textContent,'Source: NOAA National Weather Service · KBOX');
 assert.equal(app.get('pointlink').children[0].textContent,'Source: NOAA National Water Prediction Service · WSTR1');
 assert.ok(app.intervals.some(x=>x.ms===60000));
 await app.advance(layoutNow+60000,'statement-fail','fail');assert.deepEqual(labels(app),['Flood Warning','Flood Watch']);assert.match(app.status(),/Flood Statement status unavailable/);
 await app.advance(layoutNow+120000,'fail');assert.equal(app.events().length,0);assert.match(app.status(),/unavailable/);
 await app.advance(layoutNow+180000,'layout','custom');assert.deepEqual(labels(app),['Flood Warning','Flood Watch','Flood Statement']);
 for(const mode of ['fail','wrong','duplicate']){
  const a=await start('?gauge=WSTR1',layoutNow,'layout',mode);assert.equal(a.get('title').textContent,registry.stations.find(s=>s.id==='NWSWSTR1').publicName);assert.equal(a.events().length,3);
 }
 const blank=await start('?gauge=WSTR1',layoutNow,'layout','blank');assert.equal(blank.get('title').textContent,registry.points.find(p=>p.lid==='WSTR1').name);
 const t=Date.parse('2026-12-25T23:59:00-05:00'),mid=await start('?gauge=NWSWSTR1',t,'sample');
 assert.equal(mid.events().length,1);mid.get('track').children.find(e=>e.className==='dot').click();assert.match(mid.get('detail-content').textContent,/Westerly/);
 const t2=Date.parse('2026-12-26T00:01:00-05:00');await mid.advance(t2,'sample');assert.equal(mid.events().length,1);assert.match(mid.get('clock').textContent,/Dec 26/);
 await mid.advance(t2+60000,'fail');assert.equal(mid.events().length,0);assert.equal(mid.get('details').hidden,true);
 await mid.advance(t2+120000,'sample');assert.equal(mid.events().length,1);
 for(const [offset,mode] of [[180000,'malformed'],[240000,'partial']]){await mid.advance(t2+offset,mode);assert.equal(mid.events().length,0);assert.match(mid.status(),/unavailable/);}
 const wrong=await start('?gauge=WODR1',t2,'sample');assert.equal(wrong.events().length,0);
 assert.match((await start('?gauge=NWSWSTR1',t2,'fail')).status(),/unavailable/);
 assert.match((await start('')).status(),/Gauge ID required/);
 assert.match((await start('?gauge=bogus')).status(),/not in the verified registry/);
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.match(html,/For Guidance Only\. See Below for Official Weather Updates\./);
 assert.match(html,/#track\{[^}]*margin:15px 20px 2px/);assert.match(html,/#events\{[^}]*margin:17px 20px 0/);
 assert.match(html,/\.event-content\{[^}]*margin-inline:auto;grid-template-columns:144px/);
 assert.ok(!html.includes('Watch/Warning')&&!html.includes('id="checked"'));
 const report={total:registry.stations.length,passed,failed:0,method:'Node VM: controlled DOM and fetch, historical CAP fixtures; not a browser, CORS or production embed test',checks:['all existing inventory URLs and public headings','three aligned banner columns and separate date components','future watch Begins before Issued','matching statement only, no continuation duplication','exact alert links and official source lines','equal icon sizes','name-service failure/blank/duplicate/wrong ID independent from alerts','midnight and failure recovery','no gauge/wrong gauge','static layout rules'],rows:reportRows};
 if(process.argv.includes('--write-report'))fs.writeFileSync(path.join(__dirname,'app-validation.json'),JSON.stringify(report,null,2));
 console.log('PASS:',passed,'/',registry.stations.length,'gauge URLs; banner, title, statement, lifecycle and layout structure checks.');
})().catch(e=>{console.error(e);process.exitCode=1;});
