// NOAA Alert Viewer — existing Experience Builder gauge= URLs remain unchanged.
'use strict';
(()=>{
const M=window.GaugeAlerts, q=new URLSearchParams(location.search), $=id=>document.getElementById(id);
const zone='America/New_York', day=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric',year:'numeric'}),
 time=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',timeZoneName:'short'}),
 ticks=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'});
const stamp=d=>day.format(new Date(d))+' · '+time.format(new Date(d));
const dateValue=x=>typeof x==='string'?Date.parse(x):NaN;
let registry,station,point,feed=null,analysis=null,checked=null,refreshing=false,detailKey=history.state?.alertDetailKey??null,lastRenderKey='',lastSuccess=null;
const status=(label)=>{$('status').textContent=label;};
function clock(){const n=Date.now();$('clock').textContent=stamp(n);if(station&&feed?.ok)render(false);}
function rememberDetail(key){
 try{history.replaceState({...history.state,alertDetailKey:key},'');}catch{}
}
function hideDetails(){detailKey=null;rememberDetail(null);$('details').hidden=true;$('detail-content').replaceChildren();}
$('close').addEventListener('click',hideDetails);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideDetails();});
function text(parent,tag,value){const n=document.createElement(tag);n.textContent=value;parent.append(n);return n;}
function safeAlertURL(p){
 const raw=p['@id']||p.id;
 const u=String(raw||'').startsWith('urn:')?'https://api.weather.gov/alerts/'+raw:raw;
 try{const url=new URL(u);if(url.origin==='https://api.weather.gov'&&url.pathname.startsWith('/alerts/'))return url.href;}catch{}
 return null;
}
// CAP ends is the warning end; expires is only the message validity.
const longDay=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'long',month:'long',day:'numeric',year:'numeric'});
const validity=d=>longDay.format(new Date(d))+' · '+time.format(new Date(d));
function endLabel(p){
 if(Number.isFinite(dateValue(p.ends)))return 'until '+validity(p.ends);
 const when=M.bullet(p.description,'WHEN').replace(/\s+/g,' ').trim();
 return /^until further notice[.!]?$/i.test(when)?'until further notice':'end not specified by NWS';
}
function locationName(r){return (r.a.where||station.name).replace(/\s+/g,' ').replace(/\.$/,'');}
function impactsExcerpt(p){
 const raw=M.bullet(p.description,'IMPACTS').replace(/\s+/g,' ').trim();
 if(!raw)return '';
 // Match the opening three sentences in the approved example, preserving decimal stages.
 const sentences=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('en-US',{granularity:'sentence'}).segment(raw)].map(x=>x.segment.trim()):[raw];
 return sentences.slice(0,3).join(' ')+(sentences.length>3?' …':'');
}
function showDetails(r){
 detailKey=r.key;rememberDetail(r.key);
 const p=r.p, parent=$('detail-content');parent.replaceChildren();
 const head=text(parent,'div','');head.className='warning-heading';
 text(head,'strong',p.event);
 const url=safeAlertURL(p);
 if(url){
  const link=text(head,'span',' (');link.className='bulletin-link';
  const a=text(link,'a','View Here');const dest=new URL('bulletin.html',location.href);
  dest.searchParams.set('alert',url);dest.searchParams.set('return',location.pathname+location.search+location.hash);a.href=dest.href;a.target='_self';link.append(document.createTextNode(')'));
 }
 const place=text(parent,'div','');place.className='warning-heading';
 text(place,'strong',locationName(r));const suffix=text(place,'span',' '+endLabel(p));suffix.className='warning-end';
 const valid=text(parent,'div','Valid through '+(Number.isFinite(dateValue(p.expires))?validity(p.expires):'not specified by NWS'));valid.className='warning-validity';
 const impact=text(parent,'p','');impact.className='warning-impacts';
 text(impact,'strong','Impacts: ');impact.append(document.createTextNode(impactsExcerpt(p)||'Not specified by the National Weather Service.'));
 $('details').hidden=false;
}
function drawTrack(records,now){
 const track=$('track');track.replaceChildren();
 const start=now-86400000;
 // Snap the three interior tick marks to real half-hour boundaries, while
 // preserving the exact rolling 24-hour extent and warning issue positions.
 const halfHour=30*60000;
 const alignedNow=Math.floor(now/halfHour)*halfHour;
 for(let i=0;i<=4;i++){
  const tickTime=i===0?start:i===4?now:alignedNow-(4-i)*6*3600000;
  const s=text(track,'span',i===0?'24h ago':i===4?'Now':ticks.format(new Date(tickTime)));
  s.className='tick';s.style.left=(tickTime-start)/86400000*100+'%';
 }
 for(const r of records){const t=dateValue(r.p.sent);const b=document.createElement('button');
 b.className='dot'+(r.p.event==='Flood Watch'?' watch':'');b.type='button';b.style.left=Math.min(100,Math.max(0,(t-start)/86400000*100))+'%';
 const end=endLabel(r.p);b.title=r.p.event+' '+(end==='until further notice'?'Until Further Notice':end)+'\n'+locationName(r);
 b.setAttribute('aria-label',b.title);b.addEventListener('click',()=>showDetails(r));track.append(b);}
}
// Only the verified issuing office code and gauge identifier are links.
function footerLink(parent,label,href){
 const a=text(parent,'a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function renderOffice(active=[]){
 const container=$('source');container.replaceChildren();
 const validOffice=x=>typeof x==='string'&&/^K[A-Z]{3}$/.test(x);
 const offices=[...new Set(active.map(r=>r.a.v?.office).filter(validOffice))];
 if(!offices.length&&/^[A-Z]{3}$/.test(point?.wfo||''))offices.push('K'+point.wfo);
 offices.forEach((code,i)=>{
  container.append(document.createTextNode(i?', ':', '));
  footerLink(container,code,'https://www.weather.gov/'+code.slice(1).toLowerCase()+'/');
 });
}
function renderGauge(){
 const container=$('pointlink');container.replaceChildren();
 if(point?.lid&&/^[A-Z0-9]{5}$/.test(point.lid)){
  container.append(document.createTextNode(' · Gauge '));
  footerLink(container,point.lid+' · View source','https://water.noaa.gov/gauges/'+encodeURIComponent(point.lid.toLowerCase()));
 }else if(station?.org==='USGS'&&/^US\d+$/.test(station.id)){
  // An unmatched USGS station has no verified NOAA forecast-point URL.
  container.append(document.createTextNode(' · Gauge '+station.id.slice(2)));
 }
}
function render(force){
 const now=Date.now();
 const result=feed?.ok&&analysis?M.resultFor(station,analysis,now):M.dataState(station,feed,registry,now);
 const expiredSinceCheck=Boolean(analysis&&checked&&result.state==='no-match'&&M.resultFor(station,analysis,checked).active.length);
 const key=JSON.stringify([result.state,result.unresolved,expiredSinceCheck,result.active.map(r=>r.p.id??r.p['@id']),Math.floor(now/60000)]);
 if(!force&&lastRenderKey===key)return;
 lastRenderKey=key;
 renderOffice(result.active);
 const list=$('events');list.replaceChildren();drawTrack(result.active,now);
 if(result.state==='active'){
  for(const r of [...result.active].sort((a,b)=>Number(a.p.event==='Flood Watch')-Number(b.p.event==='Flood Watch'))){const b=document.createElement('button');b.type='button';b.className='event'+(r.p.event==='Flood Watch'?' watch':'');
   const onset=dateValue(r.p.onset)>now?' · begins '+time.format(new Date(r.p.onset)):'';
   text(b,'strong',r.p.event);b.append(document.createTextNode(' · issued '+time.format(new Date(r.p.sent))+onset+' · View details'));
   b.addEventListener('click',()=>showDetails(r));list.append(b);
  }
  status(result.unresolved?'Some alerts could not be associated. Check NWS.':'');
 }else if(result.state==='unavailable'){
  status('Live NWS alert data unavailable. Current alert status unknown.');
 }else if(result.state==='unmapped'){
  status(station?.mapping==='not_found'?'No official NOAA forecast-point link returned for this USGS gauge. Warning status not established.':'Gauge forecast-point identity unavailable. Warning status unknown.');
 }else if(expiredSinceCheck){
  status('Previous NWS message expired; awaiting updated warning status. Check NWS.');
 }else if(result.state==='uncertain'){
  status('No verified matching warning; one or more relevant messages could not be associated. Check NWS.');
 }else{
  status('No matching active flood watch or river flood warning returned. Not an all-clear.');
 }
 if(detailKey){const r=result.active.find(x=>x.key===detailKey);if(!r)hideDetails();else if(force)showDetails(r);}
 $('checked').textContent=result.state==='unavailable'?(lastSuccess?'Last successful retrieval: '+stamp(lastSuccess):'No successful live retrieval'):(checked?'As of: '+validity(checked):'');
}
async function fetchJSON(url){
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
 try{const response=await fetch(url,{signal:controller.signal,cache:'no-store',headers:{Accept:'application/geo+json, application/json'}});
  if(!response.ok)throw Error('HTTP '+response.status);return await response.json();
 }finally{clearTimeout(timer);}
}
async function fetchActive(initial=M.FEED){
 let next=initial,features=[],visited=new Set();
 for(let page=0;next&&page<25;page++){
  const url=new URL(next);
  if(url.origin!=='https://api.weather.gov'||!/^\/alerts(?:\/active)?$/.test(url.pathname)||visited.has(url.href))throw Error('Invalid pagination');
  visited.add(url.href);const data=await fetchJSON(url.href);
  if(data.type!=='FeatureCollection'||!Array.isArray(data.features)||data.error)throw Error('Invalid NWS response');
  if(data.features.some(f=>f?.type!=='Feature'||!f.properties||typeof f.properties.event!=='string'||typeof f.properties.status!=='string'))throw Error('Invalid alert record');
  features.push(...data.features);next=data.pagination?.next||null;
 }
 if(next)throw Error('Incomplete alert pagination');
 return {ok:true,features};
}
async function load(){
 if(refreshing||!station)return;
 refreshing=true;
 try{
  const next=await fetchActive();
  // Validate/associate before committing a successful retrieval.
  analysis=M.inspectFeed(next.features,registry,Date.now());
  if(point&&Number.isFinite(point.lat)&&Number.isFinite(point.lon)){
   const local=await fetchActive('https://api.weather.gov/alerts/active?point='+point.lat+','+point.lon+'&event=Flood%20Watch');
   const localRecords=[];
   for(const f of local.features){const p=f.properties;if(p.event!=='Flood Watch'||p.status!=='Actual')continue;
    const ids=M.hydroIds(p);if(ids.length&&!ids.includes(point.lid))continue;
    const v=M.vtecs(p).find(x=>x.product==='O'&&x.sig==='A');
    const a={kind:'point',lid:point.lid,where:point.name,v,method:'NWS geographic point query'};
    const life=M.lifecycle(p,v,Date.now());localRecords.push({key:M.eventKey(p,a),a,p,life});
   }
   localRecords.sort((a,b)=>dateValue(b.p.sent)-dateValue(a.p.sent));
   const seen=new Set();for(const r of localRecords){if(seen.has(r.key))continue;seen.add(r.key);analysis.records=analysis.records.filter(x=>x.key!==r.key);if(r.life==='invalid')analysis.invalid.push(r);else analysis.records.push(r);}
  }
  feed=next;checked=Date.now();lastSuccess=checked;
 }catch(e){feed={ok:false};analysis=null;checked=null;hideDetails();}
 finally{refreshing=false;render(true);}
}
async function init(){
 clock();setInterval(clock,1000);drawTrack([],Date.now());
 if(q.get('demo')==='1'){status('Demonstration mode — no live warnings shown.');return;}
 const requested=q.get('gauge');
 if(!requested){status('Gauge ID required. Select a river gauge in Experience Builder.');return;}
 try{registry=await fetchJSON(new URL('gauge-registry.json',location.href).href);
  if(registry.schema!==1||!Array.isArray(registry.stations)||!Array.isArray(registry.points))throw Error('Invalid registry');
  station=M.resolveGauge(requested,registry);
  if(!station){status('Gauge ID not in the verified registry. Warning status unknown.');return;}
  point=station.lid?registry.points.find(p=>p.lid===station.lid):null;
  // Prefer official NWPS name for NOAA: the feature layer contains truncated and duplicate labels.
  $('title').textContent=(point?point.name:station.name);
  renderOffice();renderGauge();
  if(station.mapping!=='verified'){feed={ok:true,features:[]};render(true);return;}
  await load();setInterval(load,60000);
 }catch(e){status('Gauge registry unavailable. Current alert status unknown.');}
}
init();
})();
