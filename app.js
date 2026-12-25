// NOAA Alert Viewer — existing Experience Builder gauge= URLs remain unchanged.
'use strict';
(()=>{
const M=window.GaugeAlerts, q=new URLSearchParams(location.search), $=id=>document.getElementById(id);
const zone='America/New_York', day=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric',year:'numeric'}),
 time=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',timeZoneName:'short'}),
 ticks=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'});
const stamp=d=>day.format(new Date(d))+' · '+time.format(new Date(d));
const dateValue=x=>typeof x==='string'?Date.parse(x):NaN;
let registry,station,feed=null,analysis=null,checked=null,refreshing=false,detailKey=null,lastRenderKey='',lastSuccess=null;
const status=(label)=>{$('status').textContent=label;};
function clock(){const n=Date.now();$('clock').textContent=stamp(n);if(station&&feed?.ok)render(false);}
function hideDetails(){detailKey=null;$('details').hidden=true;$('detail-content').replaceChildren();}
$('close').addEventListener('click',hideDetails);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideDetails();});
function text(parent,tag,value){const n=document.createElement(tag);n.textContent=value;parent.append(n);return n;}
function safeAlertURL(p){
 const raw=p['@id']||p.id;
 const u=String(raw||'').startsWith('urn:')?'https://api.weather.gov/alerts/'+raw:raw;
 try{const url=new URL(u);if(url.origin==='https://api.weather.gov'&&url.pathname.startsWith('/alerts/'))return url.href;}catch{}
 return null;
}
function showDetails(r){
 detailKey=r.key;
 const p=r.p, parent=$('detail-content');parent.replaceChildren();
 text(parent,'strong',p.event+' — '+(r.a.where||station.name));
 text(parent,'p','Issued: '+stamp(p.sent));
 if(Number.isFinite(dateValue(p.onset))&&dateValue(p.onset)>Date.now())text(parent,'p','Forecast onset: '+stamp(p.onset));
 text(parent,'p',Number.isFinite(dateValue(p.ends))?'Hazard ends: '+stamp(p.ends):'Hazard end: not specified by NWS');
 text(parent,'p','Message valid through: '+stamp(p.expires)+' (NWS may update or replace it)');
 const what=M.bullet(p.description,'WHAT'),when=M.bullet(p.description,'WHEN'),impact=M.bullet(p.description,'IMPACTS');
 if(what)text(parent,'p','What: '+what);
 if(when)text(parent,'p','When: '+when);
 if(impact)text(parent,'p','Impacts: '+impact);
 if(p.instruction)text(parent,'p',p.instruction);
 const url=safeAlertURL(p);
 if(url){const a=text(parent,'a','Full official NWS message');a.href=url;a.target='_blank';a.rel='noopener noreferrer';}
 $('details').hidden=false;
}
function drawTrack(records,now){
 const track=$('track');track.replaceChildren();
 for(let i=0;i<=4;i++){const s=text(track,'span',i===0?'24h ago':i===4?'Now':ticks.format(new Date(now-(4-i)*6*3600000)));s.className='tick';s.style.left=i*25+'%';}
 const start=now-86400000;
 for(const r of records){const t=dateValue(r.p.sent);const b=document.createElement('button');
 b.className='dot';b.type='button';b.style.left=Math.min(100,Math.max(0,(t-start)/86400000*100))+'%';
 b.title=(t<start?'Issued before timeline · ':'')+r.p.event+' · '+stamp(t);
 b.setAttribute('aria-label',b.title);b.addEventListener('click',()=>showDetails(r));track.append(b);}
}
function render(force){
 const now=Date.now();
 const result=feed?.ok&&analysis?M.resultFor(station,analysis,now):M.dataState(station,feed,registry,now);
 const expiredSinceCheck=Boolean(analysis&&checked&&result.state==='no-match'&&M.resultFor(station,analysis,checked).active.length);
 const key=JSON.stringify([result.state,result.unresolved,expiredSinceCheck,result.active.map(r=>r.p.id??r.p['@id']),Math.floor(now/60000)]);
 if(!force&&lastRenderKey===key)return;
 lastRenderKey=key;
 const list=$('events');list.replaceChildren();drawTrack(result.active,now);
 if(result.state==='active'){
  for(const r of result.active){const b=document.createElement('button');b.type='button';b.className='event';
   const onset=dateValue(r.p.onset)>now?' · begins '+time.format(new Date(r.p.onset)):'';
   text(b,'strong',r.p.event);b.append(document.createTextNode(' · issued '+time.format(new Date(r.p.sent))+onset+' · View details'));
   b.addEventListener('click',()=>showDetails(r));list.append(b);
  }
  status(result.active.length+' verified active river flood warning'+(result.active.length===1?'':'s')+(result.unresolved?' · Some alerts could not be associated.':''));
 }else if(result.state==='unavailable'){
  status('Live NWS alert data unavailable. Current warning status unknown.');
 }else if(result.state==='unmapped'){
  status(station?.mapping==='not_found'?'No official NOAA forecast-point link returned for this USGS gauge. Warning status not established.':'Gauge forecast-point identity unavailable. Warning status unknown.');
 }else if(expiredSinceCheck){
  status('Previous NWS message expired; awaiting updated warning status. Check NWS.');
 }else if(result.state==='uncertain'){
  status('No verified matching warning; one or more relevant messages could not be associated. Check NWS.');
 }else{
  status('No matching active river flood warning returned. Not an all-clear.');
 }
 if(detailKey){const r=result.active.find(x=>x.key===detailKey);if(!r)hideDetails();else if(force)showDetails(r);}
 $('checked').textContent=result.state==='unavailable'?(lastSuccess?'Last successful retrieval: '+stamp(lastSuccess):'No successful live retrieval'):(checked?'Checked '+stamp(checked):'');
}
async function fetchJSON(url){
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
 try{const response=await fetch(url,{signal:controller.signal,cache:'no-store',headers:{Accept:'application/geo+json, application/json'}});
  if(!response.ok)throw Error('HTTP '+response.status);return await response.json();
 }finally{clearTimeout(timer);}
}
async function fetchActive(){
 let next=M.FEED,features=[],visited=new Set();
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
  const point=station.lid?registry.points.find(p=>p.lid===station.lid):null;
  // Prefer official NWPS name for NOAA: the feature layer contains truncated and duplicate labels.
  $('title').textContent=(station.org==='NOAA'&&point?'NOAA · '+point.name:station.name)+' · Impact History';
  if(point){
   const a=document.createElement('a');a.href='https://water.noaa.gov/gauges/'+encodeURIComponent(point.lid.toLowerCase());a.target='_blank';a.rel='noopener noreferrer';a.textContent='Gauge '+point.lid;
   $('pointlink').append(' · ',a);
  }
  if(Number.isFinite(station.lat)&&Number.isFinite(station.lon)){const a=document.createElement('a');a.href='https://forecast.weather.gov/MapClick.php?lat='+encodeURIComponent(station.lat)+'&lon='+encodeURIComponent(station.lon);a.textContent='Local NWS alerts';a.target='_blank';a.rel='noopener noreferrer';$('pointlink').append(' · ',a);}
  if(station.mapping!=='verified'){feed={ok:true,features:[]};render(true);return;}
  await load();setInterval(load,60000);
 }catch(e){status('Gauge registry unavailable. Current warning status unknown.');}
}
init();
})();
