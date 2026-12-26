// Reproducible verification against observed CAP response, not a current weather report.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('./matcher.js'),registry=require('./gauge-registry.json'),snapshot=require('./snapshot.json'),feed=require('./active-flood-snapshot.json'),sample=require('./westerly-supplied-alert.json');
const now=Date.parse(snapshot.retrievedUtc), analysis=M.inspectFeed(feed.features,registry,now), results=[];
let n=0;
function eq(a,b,msg){assert.deepEqual(a,b,msg);n++;}
function truth(a,msg){assert.ok(a,msg);n++;}
function result(id,features=feed.features,at=now){return M.dataState(M.resolveGauge(id,registry),{ok:true,features},registry,at);}
const midnight=Date.parse('2026-12-26T00:01:00-05:00'),midnightAnalysis=M.inspectFeed(feed.features,registry,midnight);
const expected=new Map(Object.entries({BDGM3:'0024',CRAR1:'0017',FLVC3:'0032',GAYC3:'0031',HFDC3:'0021',HOPR1:'0025',JCYC3:'0007',MAYM3:'0032',MHDC3:'0031',MNTM3:'0018',NHMM3:'0019',SIMC3:'0029',STVC3:'0029',TMVC3:'0020',WODR1:'0023',WOOR1:'0033',WSTR1:'0022',YTCC3:'0006'}));
eq(registry.stations.length,388,'complete inventory');
eq(registry.stations.filter(x=>x.org==='NOAA').length,145);
eq(registry.stations.filter(x=>x.org==='USGS').length,243);
eq(new Set(registry.stations.map(x=>x.id)).size,388);
eq(registry.stations.filter(x=>x.mapping==='verified'&&x.org==='USGS').length,108);
eq(registry.stations.filter(x=>x.mapping==='not_found').length,135);
for (const g of registry.stations){
 const url=new URL(g.inventoryUrl),requested=url.searchParams.get('gauge');
 eq(M.resolveGauge(requested,registry)?.id,g.id,'actual URL '+g.id);
 const res=M.resultFor(g,analysis,now);
 if(g.mapping==='verified'){
  truth(registry.points.some(p=>p.lid===g.lid),g.id+' official point');
  truth(g.offsetKm!==null&&g.offsetKm<1,g.id+' coordinate check (not used to match)');
  if(g.org==='USGS')eq(g.nwpsUSGS,g.id.slice(2),'exact USGS crosswalk');
  const exp=expected.get(g.lid);
  eq(res.state,exp?'active':'no-match',g.id+' observed alert expectation');
  eq(res.active.map(x=>x.a.v.etn),exp?[exp]:[],g.id+' observed VTEC');
 }else{
  eq(g.org,'USGS');eq(g.mapping,'not_found');eq(res.state,'unmapped');eq(res.active.length,0);
 }
 const mid=M.resultFor(g,midnightAnalysis,midnight);
 const expectedMid=res.active.filter(x=>Date.parse(x.p.expires)>midnight&&(!x.p.ends||Date.parse(x.p.ends)>midnight));
 eq(mid.active.map(x=>x.key),expectedMid.map(x=>x.key),g.id+' simulated midnight lifecycle');
 const down=M.dataState(g,{ok:false},registry,now);
 eq(down.state,'unavailable');eq(down.active.length,0);
 results.push({station_id:g.id,organization:g.org,layer_name:g.name,nwps_lid:g.lid||'',nwps_identity:g.mapping==='verified'?'VERIFIED':'HTTP 404 — no NWPS crosswalk returned',offset_km:g.offsetKm??'',snapshot_result:res.state,warning_count:res.active.length,vtec_event:res.active.map(x=>x.key).join('; '),warning_where:res.active.map(x=>x.a.where).join('; '),nws_alert_id:res.active.map(x=>x.p.id).join('; '),issue_time:res.active.map(x=>x.p.sent).join('; '),message_expiration:res.active.map(x=>x.p.expires).join('; '),existing_url:g.inventoryUrl,url_test:'PASS',outage_test:'PASS',snapshot_test:'PASS',simulated_midnight_active_count:mid.active.length,midnight_test:'PASS'});
}
const w=result('NWSWSTR1'),j=result('WODR1');
eq(w.active.length,1);eq(j.active.length,1);
eq(w.active[0].a.lid,'WSTR1');eq(j.active[0].a.lid,'WODR1');
eq(result('US01118500').active[0].key,w.active[0].key);
eq(result('US01117500').active[0].key,j.active[0].key);
// Actual supplied earlier CAP record mentions both locations and lacks NWSLI.
truth(!sample.properties.parameters.NWSLI);
truth(sample.properties.description.includes('Wood River Junction'));
eq(result('WSTR1',[sample],Date.parse('2026-12-25T23:59:00-05:00')).state,'active');
eq(result('WSTR1',[sample],Date.parse('2026-12-26T00:01:00-05:00')).state,'active');
eq(result('WODR1',[sample],Date.parse('2026-12-26T00:01:00-05:00')).state,'no-match');
eq(result('WSTR1',[sample],Date.parse('2026-12-26T02:01:00-05:00')).state,'no-match');
// Actual newer advisory wins if both versions are delivered.
eq(result('WSTR1',[sample,...feed.features],now).active.length,1);
eq(result('WSTR1',[sample,...feed.features],now).active[0].p.id,w.active[0].p.id);
// Cancel/update tests are synthetic, not claimed as NWS events.
const clone=()=>structuredClone(w.active[0].p);
function synthetic(p){return {type:'Feature',properties:p,geometry:null};}
const cancel=clone();cancel.id='synthetic-cancel';cancel.sent=new Date(now-1000).toISOString();cancel.messageType='Cancel';cancel.parameters.VTEC=[cancel.parameters.VTEC[0].replace('.CON.','.CAN.')];
eq(result('WSTR1',[...feed.features,synthetic(cancel)],now).active.length,0);
const unlocatedCancel=structuredClone(cancel);unlocatedCancel.description='Cancellation without a WHERE section.';eq(result('WSTR1',[...feed.features,synthetic(unlocatedCancel)],now).active.length,0);
const unlocatedRevision=clone();unlocatedRevision.sent=new Date(now-1000).toISOString();unlocatedRevision.description='Update without WHERE section.';eq(result('WSTR1',[...feed.features,synthetic(unlocatedRevision)],now).state,'uncertain');
const bad=clone();bad.id='synthetic-invalid';bad.sent=new Date(now-1000).toISOString();bad.expires='not-a-date';
eq(result('WSTR1',[...feed.features,synthetic(bad)],now).state,'uncertain');
const conflict=clone();conflict.parameters.NWSLI=['WODR1'];eq(result('WSTR1',[synthetic(conflict)],now).state,'uncertain');eq(result('WODR1',[synthetic(conflict)],now).state,'uncertain');
const direct=clone();direct.parameters.NWSLI=['WSTR1'];direct.description='No WHERE section';eq(result('WSTR1',[synthetic(direct)],now).active.length,1);
const hvtec=clone();hvtec.parameters.HVTEC=['/WSTR1.2.ER.000000T0000Z.000000T0000Z.000000T0000Z.NO/'];hvtec.description='No WHERE section';eq(result('WSTR1',[synthetic(hvtec)],now).active.length,1);
const test=clone();test.status='Test';eq(result('WSTR1',[synthetic(test)],now).active.length,0);
const area=clone();area.parameters.VTEC=['/O.NEW.KBOX.FA.W.9999.000000T0000Z-000000T0000Z/'];eq(result('WSTR1',[synthetic(area)],now).active.length,0);
const future=clone();future.onset=new Date(now+3600000).toISOString();eq(result('WSTR1',[synthetic(future)],now).active.length,1);
const noWhere=clone();noWhere.description='Pawcatuck River at Westerly in the introductory paragraph only.';eq(result('WSTR1',[synthetic(noWhere)],now).state,'uncertain');
eq(result('NWSWOOR1').state,'active');eq(result('NWSWFWR1').state,'no-match');eq(result('NWSWFDR1').state,'no-match');
eq(M.resolveGauge('invalid',registry),null);eq(M.resolveGauge('01118500',registry).id,'US01118500');eq(M.resolveGauge('USGS-01118500',registry).id,'US01118500');
eq(M.dataState(M.resolveGauge('WSTR1',registry),{ok:true,features:[{error:'bad'}]},registry,now).state,'unavailable');
const csv=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
const rows=[Object.keys(results[0]),...results.map(x=>Object.values(x))].map(row=>row.map(csv).join(',')).join('\r\n')+'\r\n';
if(process.argv.includes('--write-report'))fs.writeFileSync(path.join(__dirname,'gauge-validation.csv'),rows);
const counts={};for(const row of results){const k=row.organization+' '+row.snapshot_result;counts[k]=(counts[k]||0)+1;}
const report={snapshot,counts,assertions:n,unresolvedOutsideInventory:analysis.unresolved.map(x=>({where:x.a.where,scope:x.a.scope,reason:x.a.reason})),verifiedForecastPointsWithWarnings:expected.size};
if(process.argv.includes('--write-report'))fs.writeFileSync(path.join(__dirname,'validation-summary.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
