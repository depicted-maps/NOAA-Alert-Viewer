// NOAA Alert Viewer — existing Experience Builder gauge= URLs remain unchanged.
'use strict';
(()=>{
const M=window.GaugeAlerts, q=new URLSearchParams(location.search), $=id=>document.getElementById(id);
const zone='America/New_York', day=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric',year:'numeric'}),
 time=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',timeZoneName:'short'}),
 ticks=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'});
const stamp=d=>day.format(new Date(d))+' · '+time.format(new Date(d));
const dateValue=x=>typeof x==='string'?Date.parse(x):NaN;
let registry,station,point,feed=null,analysis=null,checked=null,refreshing=false,detailKey=null,lastRenderKey='',statementUnavailable=false;
const status=(label)=>{$('status').textContent=[label,statementUnavailable?'Flood Statement status unavailable; consult NWS.':''].filter(Boolean).join(' ');};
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
 try{const url=new URL(u);if(url.origin==='https://api.weather.gov'&&/^\/alerts\/[^/]+$/.test(url.pathname)&&!url.search&&!url.hash&&url.pathname!=='/alerts/active'&&url.pathname!=='/alerts/types')return url.href;}catch{}
 return null;
}
// CAP ends is the warning end; expires is only the message validity.
const longDay=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'long',month:'long',day:'numeric',year:'numeric'});
const validity=d=>longDay.format(new Date(d))+' · '+time.format(new Date(d));
const weekday=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'long'});
const calendarDate=new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'long',day:'numeric',year:'numeric'});
function timingRow(parent,label,value){
 const row=text(parent,'span','');row.className='event-time-row';
 text(row,'span',label).className='event-time-label';
 const d=dateValue(value);
 if(Number.isFinite(d)){
  text(row,'span',weekday.format(new Date(d))).className='event-weekday';
  text(row,'span',time.format(new Date(d))).className='event-time';
  text(row,'span',calendarDate.format(new Date(d))).className='event-date';
 }else{
  text(row,'span','Not specified');text(row,'span','');text(row,'span','').className='event-date';
 }
}
function endLabel(p){
 if(Number.isFinite(dateValue(p.ends)))return 'until '+validity(p.ends);
 const when=M.bullet(p.description,'WHEN').replace(/\s+/g,' ').trim();
 return /^until further notice[.!]?$/i.test(when)?'Until Further Notice':'end not specified by NWS';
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
  const a=text(link,'a','View Here');a.href=url;a.target='_blank';a.rel='noopener noreferrer';link.append(document.createTextNode(')'));
 }
 const place=text(parent,'div','');place.className='warning-heading';
 text(place,'strong',locationName(r));const suffix=text(place,'span',' '+endLabel(p));suffix.className='warning-end';
 const valid=text(parent,'div','Valid through '+(Number.isFinite(dateValue(p.expires))?validity(p.expires):'not specified by NWS'));valid.className='warning-validity';
 const impact=text(parent,'p','');impact.className='warning-impacts';
 text(impact,'strong','Impacts: ');impact.append(document.createTextNode(impactsExcerpt(p)||'Not specified by the National Weather Service.'));
 $('details').hidden=false;
}
// Open only the selected alert in an independent, human-readable window.
function openBulletinPopup(r){
 const p=r.p;
 const width=Math.min(850,screen.availWidth),height=Math.min(700,screen.availHeight);
 const left=Math.max(0,Math.round((screen.availWidth-width)/2)),top=Math.max(0,Math.round((screen.availHeight-height)/2));
 let w;
 try{w=window.open('','_blank',`popup,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`);}catch{return;}
 if(!w)return; // Existing banner and resource links remain available.
 try{
  w.opener=null;
  const d=w.document;
  d.open();d.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NWS bulletin</title></head><body></body></html>');d.close();
  d.title=p.event+' — NWS bulletin';
  const add=(parent,tag,value,cls)=>{const n=d.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;parent.append(n);return n;};
  add(d.head,'style',`*{box-sizing:border-box}body{margin:0;background:#fff;color:#606060;font:18px/1.5 Arial,sans-serif}main{padding:32px;max-width:900px;margin:auto}h1{font-size:40px;font-weight:400;color:#333;line-height:1.15;margin:20px 0 8px}.meta,.dates{color:#666}.dates{margin:0 0 18px}.bulletin{background:#eee;padding:22px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6}dl{display:grid;grid-template-columns:90px 1fr;gap:8px;margin:24px 0}dt{font-weight:bold}dd{margin:0;overflow-wrap:anywhere}a{color:#0078c8;text-decoration:none}a:hover{text-decoration:underline}footer{text-align:right;margin-top:28px}button{background:white;color:#333;border:1px solid #ccc;border-radius:3px;padding:12px 36px;font:inherit;cursor:pointer}small{font-size:12px;color:#666} @media(max-width:500px){main{padding:16px}h1{font-size:32px}.bulletin{padding:14px}}`);
  const main=add(d.body,'main');
  const fmt=new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'2-digit',day:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
  const when=v=>Number.isFinite(dateValue(v))?fmt.format(new Date(v)):'Not specified';
  const attribution = add(main,'div','Bulletin Provided by NOAA National Weather Service (NWS) for Public Awareness');
attribution.style.fontSize = '18px';
attribution.style.textAlign = 'center';
attribution.style.fontWeight = '600';
attribution.style.marginBottom = '24px';
  add(main,'div',[p.urgency,p.status,p.severity].map(v=>v||'Unknown').join(' / '),'meta');
  add(main,'h1',p.event);
  add(main,'p','Begins: '+when(p.onset||p.effective)+' · Ends: '+(Number.isFinite(dateValue(p.ends))?when(p.ends):endLabel(p)),'dates');
  add(main,'p','Message expires: '+when(p.expires),'dates');
  add(main,'div',[p.description,p.instruction].filter(v=>typeof v==='string'&&v.trim()).join('\n\n')||'Bulletin text unavailable. Consult the National Weather Service.','bulletin');
  const dl=add(main,'dl');add(dl,'dt','Sender');const sender=add(dl,'dd');
  const link=(parent,label,url)=>{const a=add(parent,'a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  const office=r.a?.v?.office;
  if(/^K[A-Z]{3}$/.test(office||''))link(sender,p.senderName||office,'https://www.weather.gov/'+office.slice(1).toLowerCase()+'/');else sender.textContent=p.senderName||'National Weather Service';
  add(dl,'dt','Sent');add(dl,'dd',when(p.sent));
  const alerts=new URL('https://forecast.weather.gov/showsigwx.php');
  alerts.search=new URLSearchParams({warnzone:'RIZ006',warncounty:'RIC009',firewxzone:'RIZ006',local_place1:'Slocum RI',product1:p.event,lat:'41.5242',lon:'-71.5409'}).toString();
  link(main,'View all watches, warnings and advisories',alerts.href);
  const footer=add(main,'footer');const ok=add(footer,'button','OK');ok.type='button';ok.addEventListener('click',()=>w.close());
  d.addEventListener('keydown',e=>{if(e.key==='Escape')w.close();});
  w.focus();
 }catch(e){try{w.close();}catch{}}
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
 const end=endLabel(r.p);b.title=r.p.event+' '+end+'\n'+locationName(r);
 b.setAttribute('aria-label',b.title);b.addEventListener('click',()=>openBulletinPopup(r));track.append(b);}
}
// Official resource links: one whole line per verified office and forecast point.
function footerLink(parent,label,href){
 const a=text(parent,'a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function renderOffice(active=[]){
 const container=$('source');container.replaceChildren();
 const validOffice=x=>typeof x==='string'&&/^K[A-Z]{3}$/.test(x);
 const offices=[...new Set(active.map(r=>r.a.v?.office).filter(validOffice))];
 if(!offices.length&&/^[A-Z]{3}$/.test(point?.wfo||''))offices.push('K'+point.wfo);
 for(const code of offices)footerLink(container,'Source: NOAA National Weather Service · '+code,'https://www.weather.gov/'+code.slice(1).toLowerCase()+'/');
 if(!offices.length)footerLink(container,'Source: NOAA National Weather Service','https://www.weather.gov/');
}
function renderGauge(){
 const container=$('pointlink');container.replaceChildren();
 if(point?.lid&&/^[A-Z0-9]{5}$/.test(point.lid)){
  footerLink(container,'Source: NOAA National Water Prediction Service · '+point.lid,'https://water.noaa.gov/gauges/'+encodeURIComponent(point.lid.toLowerCase()));
 }else{
  footerLink(container,'Source: NOAA National Water Prediction Service','https://water.noaa.gov/');
 }
}
// An exact current NWS CAP record is safer than an office-wide "latest" FLW/FLS/FFA page.
// Each banner links to its own alert ID, not to a different river's text product.
const rank={'Flood Warning':0,'Flood Watch':1,'Flood Statement':2};
// Separate map popup; timeline dots continue to use openBulletinPopup.
function openAlertMap(r){
 const p=r.p,url=safeAlertURL(p); if(!url)return;
 const w=window.open('','_blank','popup,width=900,height=740,resizable=yes,scrollbars=yes');
 if(!w)return;
 w.opener=null;
 const d=w.document;d.open();d.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>');d.close();
 d.title=p.event+' — NWS alert map';
 const add=(parent,tag,value)=>{const n=d.createElement(tag);if(value!=null)n.textContent=value;parent.append(n);return n;};
 add(d.head,'style','body{font:16px Arial,sans-serif;margin:20px;color:#333;height:calc(100vh - 40px);display:flex;flex-direction:column}h1{margin:0 0 12px;font-size:30px}p{margin:6px 0}#alert-map{flex:1 0 250px;min-height:250px;margin-top:16px;background:#eee}#alert-map[hidden]{display:none}small{display:block;margin-top:8px}');
 const fmt=v=>Number.isFinite(dateValue(v))?new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'2-digit',day:'2-digit',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(v)):'Not specified by NWS';
 add(d.body,'h1',p.event);add(d.body,'p','Begins: '+fmt(p.onset||p.effective));add(d.body,'p','Ends: '+(Number.isFinite(dateValue(p.ends))?fmt(p.ends):endLabel(p)));
 const map=add(d.body,'div');map.id='alert-map';const msg=add(d.body,'p','Loading official NWS alert boundaries…');
 add(d.body,'small','Source: NOAA National Weather Service (NWS)');
 const css=add(d.head,'link');css.rel='stylesheet';css.href='https://js.arcgis.com/4.34/esri/themes/light/main.css';
 const js=d.createElement('script');
 const ready=new Promise((resolve,reject)=>{js.onload=()=>{try{w.require(['esri/WebMap','esri/views/MapView','esri/layers/GeoJSONLayer'],(WebMap,MapView,GeoJSONLayer)=>resolve({WebMap,MapView,GeoJSONLayer}),reject);}catch(e){reject(e);}};js.onerror=reject;});js.src='https://js.arcgis.com/4.34/';d.head.append(js);
 (async()=>{try{
  const f=await fetchJSON(url);const a=f.properties||f;
  const valid=g=>g&&['Polygon','MultiPolygon'].includes(g.type)&&Array.isArray(g.coordinates)&&g.coordinates.length;
  let features=[],partial=false;
  if(valid(f.geometry))features=[{type:'Feature',properties:{},geometry:f.geometry}];
  else{
   const zones=[...new Set(a.affectedZones||[])];
   const results=await Promise.allSettled(zones.map(async z=>{const u=new URL(z);if(u.origin!=='https://api.weather.gov'||!/^\/zones\/[a-z]+\/[A-Z0-9]+$/.test(u.pathname)||u.search||u.hash)throw Error('Invalid zone URL');const g=await fetchJSON(u.href);if(!valid(g.geometry))throw Error('Missing zone geometry');return {type:'Feature',properties:{},geometry:g.geometry};}));
   features=results.filter(x=>x.status==='fulfilled').map(x=>x.value);partial=results.some(x=>x.status==='rejected');
  }
  if(!features.length||partial)throw Error('Complete official polygon or zone geometry unavailable.');
  const {WebMap,MapView,GeoJSONLayer}=await ready;if(w.closed)return;
  const webmap=new WebMap({portalItem:{id:'018bacd5993d435cbbc642d25a8ee214',portal:{url:'https://depicted.maps.arcgis.com'}}});
  const blob=new w.Blob([JSON.stringify({type:'FeatureCollection',features})],{type:'application/geo+json'});
  const blobURL=w.URL.createObjectURL(blob);
  w.addEventListener('pagehide',()=>w.URL.revokeObjectURL(blobURL),{once:true});
  const palette={'Flood Watch':[46,139,87],'Flood Warning':[0,255,0],'Flash Flood Warning':[139,0,0],'Tornado Watch':[255,255,0],'Tornado Warning':[255,0,0],'Severe Thunderstorm Watch':[219,112,147],'Severe Thunderstorm Warning':[255,165,0]};
  const color=palette[p.event]||[102,102,102];
  const layer=new GeoJSONLayer({url:blobURL,title:p.event,popupEnabled:false,renderer:{type:'simple',symbol:{type:'simple-fill',color:[...color,0.25],outline:{color:[...color,1],width:2}}}});
  await webmap.load();webmap.add(layer);
  const view=new MapView({container:map,map:webmap,popupEnabled:false,constraints:{snapToZoom:false}});
  await view.when();await layer.load();
  // Initial framing is the full HUC08 01100007 watershed, not the alert geometry.
  // WGS84 bounds derived from the bundled pawcatuck-huc8.geojson.
  await view.goTo({xmin:-71.93323019408751,ymin:41.31577401225053,xmax:-71.48661179338097,ymax:41.681416305137816,spatialReference:{wkid:4326}},{animate:false});
  const legend=d.createElement('div');legend.style.cssText='background:white;color:#333;padding:10px 14px;box-shadow:0 1px 5px #777;font:14px Arial,sans-serif';
  const swatch=add(legend,'span','');swatch.style.cssText=`display:inline-block;width:24px;height:14px;vertical-align:middle;margin-right:8px;border:2px solid rgb(${color.join(',')});background:rgba(${color.join(',')},.25)`;
  add(legend,'span',p.event);view.ui.add(legend,'bottom-left');
  msg.textContent=(valid(f.geometry)?'Official NWS alert polygon.':'Official NWS affected zones (not a precise flood boundary).')+(partial?' Some zone boundaries could not be loaded.':'');
 }catch(e){msg.textContent='Map unavailable: official alert boundaries or map resources could not be loaded. Consult the official NWS alert.';map.hidden=true;}})();
 ready.catch(()=>{});
}

function renderBanner(parent,r,now){
 const url=safeAlertURL(r.p),b=document.createElement(url?'a':'div');
 b.className='event'+(r.p.event==='Flood Watch'?' watch':'');
 if(url){b.href=url;b.target='_blank';b.rel='noopener noreferrer';
  b.addEventListener('click',e=>{e.preventDefault();openAlertMap(r);});
 }
 const content=text(b,'span','');content.className='event-content';
 const label=text(content,'span','');label.className='event-name';
 const img=document.createElement('img');img.className='event-icon';img.src='assets/warning-triangle.png';img.alt='';img.width=20;img.height=20;
 // A missing asset must not hide the alert title or leave a broken-image glyph.
 img.addEventListener('error',()=>{img.hidden=true;});
 if (r.p.event !== 'Flood Warning') img.style.visibility = 'hidden'; label.append(img); text(label,'strong',r.p.event);
 const timing=text(content,'span','');timing.className='event-timing';
 if(dateValue(r.p.onset)>dateValue(r.p.sent))timingRow(timing,'Begins',r.p.onset);
 if (r.p.event !== 'Flood Watch' || !(dateValue(r.p.onset) > dateValue(r.p.sent))) timingRow(timing,'Issued',r.p.sent);
 if(Number.isFinite(dateValue(r.p.ends)))timingRow(timing,'Ends',r.p.ends);
 else if(endLabel(r.p)==='Until Further Notice'){const row=text(timing,'span','');row.className='event-time-row';text(row,'span','Ends:').className='event-time-label';const value=text(row,'span','Until Further Notice');value.style.gridColumn='span 3';}
 const detail=text(content,'span',url?'View Map':'Map unavailable');detail.className='event-detail';
 parent.append(b);
}
// Supplemental Flood Statements must be separately classified by NWS as such.
// Do not turn a routine FLS warning continuation, cancellation or watch into a third hazard.
// Match one explicit NWSLI or a unique full WHERE name with official office/zone scope.
function statementRecords(features,now){
 const records=[];
 for(const f of features){
  const p=f.properties;
  if(p.event!=='Flood Statement'||p.status!=='Actual')continue;
  const all=M.vtecs(p);
  if(all.some(v=>v.sig==='W'||v.sig==='A')||all.length>1)continue;
  const v=all[0];
  if(v&&v.product!=='O')continue;
  const ids=M.hydroIds(p),where=M.bullet(p.description,'WHERE');
  if(ids.length>1)continue;
  const office=v?.office||((p.parameters?.AWIPSidentifier||[]).find(x=>/^FLS[A-Z]{3}$/.test(x))||'').replace(/^FLS/,'K');
  const states=[...new Set((p.geocode?.UGC||[]).map(x=>String(x).slice(0,2)))];
  const names=where?registry.points.filter(g=>(!office||'K'+g.wfo===office)&&(!states.length||states.includes(g.state))&&[g.name,...(g.aliases||[])].some(n=>M.normalize(n)===M.normalize(where))):[];
  if(ids.length===1){
   if(ids[0]!==point.lid||names.length===1&&names[0].lid!==point.lid)continue;
  }else if(!(office||states.length)||names.length!==1||names[0].lid!==point.lid)continue;
  if(!safeAlertURL(p))continue;
  const a={kind:'point',lid:point.lid,where:where||point.name,v,method:ids.length?'NWSLI/H-VTEC':'unique full WHERE'};
  records.push({key:'STATEMENT:'+M.eventKey(p,a),a,p,life:M.lifecycle(p,v,now)});
 }
 records.sort((a,b)=>(dateValue(b.p.sent)||0)-(dateValue(a.p.sent)||0));
 const latest=new Map(),invalid=new Set();
 for(const r of records){if(r.life==='invalid')invalid.add(r.key);else if(!latest.has(r.key))latest.set(r.key,r);}
 const retired=new Set();
 for(const r of records)for(const ref of r.p.references||[]){
  const id=ref?.identifier||ref?.id||ref?.['@id'];
  if(typeof id==='string')retired.add(id.replace(/^https:\/\/api\.weather\.gov\/alerts\//,''));
 }
 return [...latest.values()].filter(r=>!invalid.has(r.key)&&!r.p.replacedBy&&!retired.has(String(r.p.id||r.p['@id']).replace(/^https:\/\/api\.weather\.gov\/alerts\//,'')));
}
function render(force){
 const now=Date.now();
 const result=feed?.ok&&analysis?M.resultFor(station,analysis,now):M.dataState(station,feed,registry,now);
 const expiredSinceCheck=Boolean(analysis&&checked&&result.state==='no-match'&&M.resultFor(station,analysis,checked).active.length);
 const key=JSON.stringify([result.state,result.unresolved,expiredSinceCheck,statementUnavailable,result.active.map(r=>r.p.id??r.p['@id']),Math.floor(now/60000)]);
 if(!force&&lastRenderKey===key)return;
 lastRenderKey=key;
 renderOffice(result.active);
 const list=$('events');list.replaceChildren();drawTrack(result.active,now);
 if(result.state==='active'){
  for(const r of [...result.active].sort((a,b)=>(rank[a.p.event]??99)-(rank[b.p.event]??99)))renderBanner(list,r,now);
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
  if(result.state==='no-match'&&feed?.ok&&analysis&&checked&&!result.unresolved&&!statementUnavailable&&station?.mapping==='verified'&&result.active.length===0){
   const bar=text(list,'a','No Active Flood Watches or Warnings');
   bar.className='event';
   bar.href='https://www.weather.gov/box/';bar.target='_blank';bar.rel='noopener noreferrer';
   bar.title='Visit the NWS Boston/Norton Forecast Office (KBOX)';
   Object.assign(bar.style,{background:'#3C3C3C',borderColor:'#3C3C3C',color:'#FFFFFF',textAlign:'center',justifyContent:'center',alignItems:'center',fontSize:'12px',fontWeight:'400',textDecoration:'none'});
  }
  status('No matching active flood warning, watch or gauge-specific statement returned. Not an all-clear.');
 }
 if(detailKey){const r=result.active.find(x=>x.key===detailKey);if(!r)hideDetails();else if(force)showDetails(r);}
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
  const nextAnalysis=M.inspectFeed(next.features,registry,Date.now());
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
   const seen=new Set();for(const r of localRecords){if(seen.has(r.key))continue;seen.add(r.key);nextAnalysis.records=nextAnalysis.records.filter(x=>x.key!==r.key);if(r.life==='invalid')nextAnalysis.invalid.push(r);else nextAnalysis.records.push(r);}
  }
  statementUnavailable=false;
  if(point){
   try{
    const url=new URL(M.FEED);url.searchParams.set('event','Flood Statement');
    const statements=await fetchActive(url.href);
    nextAnalysis.records.push(...statementRecords(statements.features,Date.now()));
   }catch{statementUnavailable=true;}
  }
  analysis=nextAnalysis;feed=next;checked=Date.now();
 }catch(e){feed={ok:false};analysis=null;checked=null;statementUnavailable=false;hideDetails();}
 finally{refreshing=false;render(true);}
}
// Public-facing name is presentation data only. Never use it to resolve alerts.
const NAME_SERVICE='https://services5.arcgis.com/NxeeqH1IK7OVfjPU/arcgis/rest/services/DEMO___StreamGaugesLive/FeatureServer/2/query';
const publicName=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=500?(v.trim().replace(/^(?:NOAA|USGS)\s*-\s*/i,'').trim()||null):null;
function gaugeHeading(){return publicName(station.publicName)||(point?point.name:station.name.replace(/^(?:NOAA|USGS)\s*-\s*/i,''));}
async function refreshPublicName(){
 const selected=station;
 // The registry ID is canonical; whitelist before constructing the ArcGIS SQL filter.
 if(!/^(?:NWS[A-Z0-9]{5}|US\d+)$/.test(selected.id))return;
 const url=new URL(NAME_SERVICE);
 url.search=new URLSearchParams({f:'json',where:"stationid = '"+selected.id+"'",outFields:'stationid,Public_Name',returnGeometry:'false'}).toString();
 try{
  const data=await fetchJSON(url.href);
  if(data.error||data.exceededTransferLimit||!Array.isArray(data.features)||data.features.length!==1)return;
  const a=data.features[0]?.attributes;
  if(a?.stationid!==selected.id||station!==selected)return;
  // Blank live value intentionally falls back to the canonical gauge name.
  $('title').textContent=(publicName(a.Public_Name)||(point?point.name:selected.name.replace(/^(?:NOAA|USGS)\s*-\s*/i,'')))+' Watch/Warning';
 }catch{/* Keep the cached/public or canonical title; NOAA alert retrieval is independent. */}
}
async function init(){
 clock();setInterval(clock,1000);drawTrack([],Date.now());
 if(q.get('demo')==='1'){status('Demonstration mode — no live warnings shown.');return;}
 const requested=q.get('gauge');
 if(!requested){status('Gauge ID required. Select a river gauge in Experience Builder.');return;}
 try{registry=await fetchJSON(new URL('gauge-registry.json',location.href).href);
  station=M.resolveGauge(requested,registry);
  if(!station){status('Gauge ID not in the verified registry. Warning status unknown.');return;}
  point=station.lid?registry.points.find(p=>p.lid===station.lid):null;
  $('title').style.fontSize='12px';
  $('title').textContent=gaugeHeading()+' Timeline';
  void refreshPublicName();
  renderOffice();renderGauge();
  if(station.mapping!=='verified'){feed={ok:true,features:[]};render(true);return;}
  await load();setInterval(()=>{void refreshPublicName();return load();},60000);
 }catch(e){status('Gauge registry unavailable. Current alert status unknown.');}
}
init();
})();