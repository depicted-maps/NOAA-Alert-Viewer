// Execute the complete app.js in a controlled DOM/network harness.
// This validates rendering state and interactions, NOT a real browser layout/CORS test.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const M=require('../matcher.js'),registry=require('../gauge-registry.json'),feed=require('./active-flood-snapshot.json'),sample=require('./westerly-supplied-alert.json'),snapshot=require('./snapshot.json');
const code=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),now=Date.parse(snapshot.retrievedUtc),analysis=M.inspectFeed(feed.features,registry,now);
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
async function start(query,t=now,initial='live'){
 let current=t,mode=initial,calls=0;const intervals=[],ids=new Map();
 const document={getElementById:id=>{if(!ids.has(id))ids.set(id,new Element(id));return ids.get(id);},createElement:tag=>new Element(tag),createTextNode:v=>String(v),addEventListener(){}};
 document.getElementById('details').hidden=true;
 class ControlledDate extends Date{constructor(...args){super(...(args.length?args:[current]));}static now(){return current;}}
 const fetch=async(url)=>{
  url=String(url);if(url.includes('gauge-registry.json'))return {ok:true,json:async()=>registry};
  calls++;
  if(mode==='fail')return {ok:false,status:503};
  if(mode==='malformed')return {ok:true,json:async()=>({error:'invalid'})};
  if(mode==='partial'&&!url.includes('cursor='))return {ok:true,json:async()=>({type:'FeatureCollection',features:[sample],pagination:{next:'https://api.weather.gov/alerts?cursor=bad'}})};
  if(mode==='partial')return {ok:false,status:503};
  if(mode==='sample')return {ok:true,json:async()=>({type:'FeatureCollection',features:[sample]})};
  return {ok:true,json:async()=>feed};
 };
 const context=vm.createContext({window:{GaugeAlerts:M},location:{search:query,href:'https://depicted-maps.github.io/NOAA-Alert-Viewer/'+query},document,URL,URLSearchParams,Date:ControlledDate,Intl,AbortController,fetch,setInterval:(fn,ms)=>{intervals.push({fn,ms});},setTimeout:()=>0,clearTimeout:()=>{}});
 vm.runInContext(code,context,{filename:'app.js'});for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
 const get=id=>document.getElementById(id);
 return {get,events:()=>get('events').children.length,status:()=>get('status').textContent,requests:()=>calls,
   advance:async(t,m)=>{current=t;if(m)mode=m;for(const timer of intervals)await timer.fn();for(let i=0;i<3;i++)await new Promise(r=>setImmediate(r));}};
}
(async()=>{
 let passed=0;const rows=[];
 for(const g of registry.stations){
  const want=M.resultFor(g,analysis,now),app=await start(new URL(g.inventoryUrl).search);
  assert.equal(app.events(),want.active.length,g.id);
  assert.ok(want.state==='active'?app.status().includes('verified active'):want.state==='unmapped'?app.status().includes('No official NOAA forecast-point link'):app.status().includes('No matching active'),g.id);
  if(g.mapping==='verified')assert.equal(app.requests(),1,g.id);
  else assert.equal(app.requests(),0,g.id);
  if(want.active.length){app.get('events').children[0].click();assert.equal(app.get('details').hidden,false);assert.ok(app.get('detail-content').textContent.includes(want.active[0].a.where));}
  rows.push({stationId:g.id,result:'PASS',renderedWarnings:app.events(),status:app.status()});passed++;
 }
 const t=Date.parse('2026-12-25T23:59:00-05:00'),app=await start('?gauge=NWSWSTR1',t,'sample');
 assert.equal(app.events(),1);app.get('events').children[0].click();assert.ok(app.get('detail-content').textContent.includes('Westerly'));
 const t2=Date.parse('2026-12-26T00:01:00-05:00');await app.advance(t2,'sample');assert.equal(app.events(),1);assert.match(app.get('clock').textContent,/Dec 26/);
 await app.advance(t2+60000,'fail');assert.equal(app.events(),0);assert.match(app.status(),/unavailable/);assert.equal(app.get('details').hidden,true);
 await app.advance(t2+120000,'sample');assert.equal(app.events(),1);
 await app.advance(t2+180000,'malformed');assert.equal(app.events(),0);assert.match(app.status(),/unavailable/);
 await app.advance(t2+240000,'partial');assert.equal(app.events(),0);assert.match(app.status(),/unavailable/);
 const wrong=await start('?gauge=WODR1',t2,'sample');assert.equal(wrong.events(),0);
 const initialFailure=await start('?gauge=NWSWSTR1',t2,'fail');assert.match(initialFailure.status(),/unavailable/);assert.equal(initialFailure.events(),0);
 const noGauge=await start('');assert.match(noGauge.status(),/Gauge ID required/);
 const unknown=await start('?gauge=bogus');assert.match(unknown.status(),/not in the verified registry/);
 const report={total:registry.stations.length,passed,failed:0,method:'Node VM executing full app.js with controlled DOM and fetch; not a browser layout or production embed test',lifecycleTests:['actual Westerly CAP alert across simulated midnight','HTTP 503 removes old active warning and details','successful response recovers warning','malformed response produces unavailable','partial pagination produces unavailable','Westerly alert not shown for WODR1','initial failure explicit','missing and unknown IDs explicit'],rows};
 fs.writeFileSync(path.join(__dirname,'app-validation.json'),JSON.stringify(report,null,2));
 console.log('App runtime harness:',passed,'/ 388 gauge URLs passed; eight lifecycle checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
