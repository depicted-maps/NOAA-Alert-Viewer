// NOAA Alert Viewer — gauge association and CAP lifecycle. No network side effects.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GaugeAlerts=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const REGION=['CT','MA','RI','NH','ME','VT','NY','NJ'];
const FEED='https://api.weather.gov/alerts/active?area='+REGION.join(',')+'&event=Flood%20Warning';
const cleanId=x=>String(x??'').trim().toUpperCase();
const array=x=>Array.isArray(x)?x:[];
const validDate=x=>typeof x==='string'&&x.length?Date.parse(x):NaN;
const unique=x=>[...new Set(x)];
function normalize(s,loose=false){
  let x=String(s??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/^(noaa|usgs)\s*[-:]\s*/,'').replace(/\s*\((ct|ma|ri|nh|me|vt|ny|nj)\)\s*/g,' ')
    .replace(/\s*,\s*(ct|ma|ri|nh|me|vt|ny|nj)\s*$/,'').replace(/[^a-z0-9]+/g,' ')
    .trim().replace(/\briver(?=\s+(?:at|near|above|below)\b)/g,' ').replace(/\s+/g,' ').trim();
  if(loose)x=x.replace(/\b(at|near)\b/g,' @ ');
  return x.replace(/\s+/g,' ').trim();
}
function bullet(description,label){
  const escaped=label.replace(/[^A-Z]/g,'');
  const r=new RegExp('(?:^|\\n)\\s*\\*\\s*'+escaped+'\\s*\\.\\.\\.([\\s\\S]*?)(?=\\n\\s*\\*\\s*[A-Z][A-Z ]*\\.\\.\\.|$)','i');
  return (String(description??'').match(r)?.[1]??'').trim();
}
function vtecs(p){
  return array(p.parameters?.VTEC).flatMap(s=>{
    const m=String(s).match(/\/([A-Z])\.([A-Z]{3})\.([A-Z0-9]{4})\.([A-Z]{2})\.([A-Z])\.(\d{4})\.(\d{6}T\d{4}Z)-(\d{6}T\d{4}Z)\//);
    return m?[{product:m[1],action:m[2],office:m[3],phenom:m[4],sig:m[5],etn:m[6],start:m[7],end:m[8]}]:[];
  });
}
function hydroIds(p){
  const explicit=array(p.parameters?.NWSLI).map(cleanId).filter(x=>/^[A-Z0-9]{5}$/.test(x)&&x!=='00000');
  for(const v of [...array(p.parameters?.HVTEC),...array(p.parameters?.['H-VTEC'])]){
    const m=String(v).match(/\/([A-Z0-9]{5})\.[0-9NU]\.[A-Z]{2}\./);
    if(m&&m[1]!=='00000')explicit.push(m[1]);
  }
  return unique(explicit);
}
function resolveGauge(value,registry){
  const id=cleanId(value);
  const canonical=id.replace(/^NWS(?=[A-Z0-9]{5}$)/,'').replace(/^USGS-?(?=\d+$)/,'US');
  return registry.stations.find(s=>s.id===id||s.id===canonical||s.org==='NOAA'&&s.lid===canonical||s.org==='USGS'&&/^\d+$/.test(canonical)&&s.id==='US'+canonical)||null;
}
function buildIndex(registry){
  const catalog=new Map(registry.points.map(p=>[p.lid,p]));
  const exact=new Map(),loose=new Map();
  for(const p of registry.points)for(const name of unique([p.name,...array(p.aliases)])){
    for(const [map,flag] of [[exact,false],[loose,true]]){
      const k=normalize(name,flag);if(!k)continue;
      if(!map.has(k))map.set(k,new Set());map.get(k).add(p.lid);
    }
  }
  return {catalog,exact,loose};
}
function scopeOf(p,v){
  return {office:v?.office?.replace(/^K/, '')||null,states:unique(array(p.geocode?.UGC).map(x=>String(x).slice(0,2).toUpperCase()).filter(x=>/^[A-Z]{2}$/.test(x)))};
}
function findWhere(p,index,scope){
  const where=bullet(p.description,'WHERE');
  if(!where)return {where,candidates:[],method:'missing WHERE'};
  // Never match introductory narrative, county, or a substring of another point name.
  function candidates(map,flag){
    const ids=[...(map.get(normalize(where,flag))||[])];
    return ids.filter(id=>{const g=index.catalog.get(id);return scope.office?g.wfo===scope.office:scope.states.length?scope.states.includes(g.state):true;});
  }
  const strict=candidates(index.exact,false);
  if(strict.length)return {where,candidates:strict,method:'exact WHERE + forecast office/zone scope'};
  const relaxed=candidates(index.loose,true);
  return {where,candidates:relaxed,method:'unique full stream/locality (at/near only) + forecast office/zone scope'};
}
function association(f,index){
  const p=f.properties||{},all=vtecs(p),v=all.find(x=>x.product==='O'&&x.phenom==='FL'&&x.sig===(p.event==='Flood Watch'?'A':'W'));
  if(!['Flood Warning','Flood Watch'].includes(p.event)||p.status!=='Actual')return {kind:'excluded'};
  // Area flood warnings are not a station forecast. Unknown VTEC phenom cannot be treated as FL.
  if(all.length&&!v)return {kind:'area-or-other'};
  const scope=scopeOf(p,v),ids=hydroIds(p),w=findWhere(p,index,scope);
  if(p.event==='Flood Watch'&&!ids.length&&!w.candidates.length)return {kind:'area-or-other'};
  if(all.filter(x=>x.product==='O'&&x.phenom==='FL'&&x.sig===(p.event==='Flood Watch'?'A':'W')).length>1)return {kind:'unresolved',scope,where:w.where,reason:'multiple forecast events',v:null};
  if(ids.length>1)return {kind:'unresolved',scope,where:w.where,reason:'multiple hydrologic IDs',v};
  if(ids.length===1){
    if(w.candidates.length===1&&w.candidates[0]!==ids[0])return {kind:'unresolved',scope,where:w.where,reason:'conflicting ID and WHERE',v};
    return {kind:'point',lid:ids[0],scope,where:w.where,method:'NWSLI/H-VTEC',v};
  }
  if(w.candidates.length===1&&(scope.office||scope.states.length))return {kind:'point',lid:w.candidates[0],scope,where:w.where,method:w.method,v};
  return {kind:'unresolved',scope,where:w.where,reason:w.candidates.length?'ambiguous WHERE':'unrecognized forecast point',v};
}
function lifecycle(p,v,now){
  const sent=validDate(p.sent), expires=validDate(p.expires), ends=validDate(p.ends);
  if(!Number.isFinite(sent)||sent>now+120000)return 'invalid';
  if(p.messageType==='Cancel'||['CAN','EXP','UPG'].includes(v?.action))return 'inactive';
  if(!Number.isFinite(expires)||p.ends!=null&&!Number.isFinite(ends))return 'invalid';
  if(!['Alert','Update'].includes(p.messageType))return 'invalid';
  if(sent>now+120000)return 'invalid';
  if(expires<=now||Number.isFinite(ends)&&ends<=now)return 'inactive';
  // Future onset is a valid active forecast warning. CAP expires is message validity,
  // not a substitute for the hazard's end; null ends means no stated end time.
  return 'active';
}
function eventKey(p,a){
  const v=a.v;return v?[v.office,v.phenom,v.sig,v.etn,a.lid].join(':'):'CAP:'+String(p.id??p['@id']??'');
}
function relevant(scope,point){return (!scope.office||scope.office===point.wfo)&&(!scope.states.length||scope.states.includes(point.state))}
function inspectFeed(features,registry,now=Date.now()){
  const idx=buildIndex(registry),records=[],unresolved=[];
  for(const f of features){
    if(!f||typeof f!=='object'||!f.properties||typeof f.properties.event!=='string')throw Error('Malformed CAP feature');
    const a=association(f,idx),p=f.properties;
    if(a.kind==='unresolved'){unresolved.push({a,p,life:lifecycle(p,a.v,now)});continue;}
    if(a.kind!=='point')continue;
    const key=eventKey(p,a);if(!p.id&&!p['@id']&&!f.id)throw Error('CAP identifier missing');
    records.push({key,a,p,life:lifecycle(p,a.v,now)});
  }
  // A newer unassociated revision with the same VTEC event must not leave an
  // older point warning looking current. Only use a uniquely known event key.
  for(const u of unresolved){
    const v=u.a.v;if(!v)continue;
    const matches=records.filter(r=>r.a.v&&['office','phenom','sig','etn'].every(k=>r.a.v[k]===v[k]));
    const lids=unique(matches.map(r=>r.a.lid));
    if(lids.length!==1)continue;
    const newest=matches.sort((a,b)=>(validDate(b.p.sent)||0)-(validDate(a.p.sent)||0))[0];
    if(!Number.isFinite(validDate(u.p.sent))||validDate(u.p.sent)>=validDate(newest.p.sent)){
      records.push({key:newest.key,a:{...newest.a,v},p:u.p,life:u.life==='inactive'?'inactive':'invalid'});
    }
  }
  // Select newest first, including cancellation/expired records, so a superseded
  // warning cannot be resurrected. Invalid dates are surfaced, not sorted as zero.
  records.sort((x,y)=>(validDate(y.p.sent)||0)-(validDate(x.p.sent)||0));
  const newest=new Map(),invalid=[];
  for(const r of records){if(r.life==='invalid'){invalid.push(r);continue;}if(!newest.has(r.key))newest.set(r.key,r);}
  // If an invalid update shares a key, current state cannot be established.
  for(const r of invalid)newest.delete(r.key);
  return {records:[...newest.values()],unresolved:unresolved.filter(r=>r.life!=='inactive'),invalid,idx};
}
function resultFor(station,analysis,now=Date.now()){
  if(!station||!station.lid||station.mapping!=='verified')return {state:'unmapped',active:[],unresolved:0};
  const point=analysis.idx.catalog.get(station.lid);
  if(!point)return {state:'unmapped',active:[],unresolved:0};
  const active=analysis.records.filter(r=>r.a.lid===station.lid&&lifecycle(r.p,r.a.v,now)==='active');
  const unresolved=analysis.unresolved.filter(r=>relevant(r.a.scope,point)).length+analysis.invalid.filter(r=>r.a.lid===station.lid).length;
  return {state:active.length?'active':unresolved?'uncertain':'no-match',active,unresolved};
}
function dataState(station,feed,registry,now=Date.now()){
  if(!feed||feed.ok!==true||!Array.isArray(feed.features))return {state:'unavailable',active:[],unresolved:0};
  try{return resultFor(station,inspectFeed(feed.features,registry,now),now)}catch(e){return {state:'unavailable',active:[],unresolved:0};}
}
return {REGION,FEED,normalize,bullet,vtecs,hydroIds,resolveGauge,buildIndex,association,lifecycle,eventKey,inspectFeed,resultFor,dataState};
});
