// Display an exact NWS text product; never substitute the latest unrelated bulletin.
'use strict';
(()=>{
 const status=document.getElementById('status'),message=document.getElementById('message');
 const api='https://api.weather.gov',q=new URLSearchParams(location.search);
 // Stay within the original EB iframe; never navigate the outer EB application.
 // Only permit a return destination in this exact viewer directory.
 const back=document.getElementById('back');
 const root=new URL('./',location.href);
 function viewerURL(value){
  if(!value)return null;
  try{
   const u=new URL(value,root);
   return u.origin===root.origin&&!u.username&&!u.password&&
    (u.pathname===root.pathname||u.pathname===root.pathname+'index.html')?u:null;
  }catch{return null;}
 }
 const ref=viewerURL(document.referrer);
 const previous=viewerURL(q.get('return'))||ref||root;
 back.href=previous.href;
 back.addEventListener('click',event=>{
  // A normal same-frame link creates a joint session-history entry.
  // Direct/bookmarked bulletin URLs fall back to the verified viewer URL.
  if(ref&&ref.href===previous.href&&history.length>1&&
     !event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
   event.preventDefault();history.back();
  }
 });

 function urlFor(value,kind){
  const u=new URL(value);
  if(u.origin!==api||u.username||u.password||u.search||u.hash||
     !new RegExp('^/'+kind+'/[^/]+$').test(u.pathname))throw Error('Invalid NWS source URL');
  return u.href;
 }
 async function json(url){
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),15000);
  try{const res=await fetch(url,{signal:ac.signal,headers:{Accept:'application/ld+json, application/json, application/geo+json'}});
   if(!res.ok)throw Error('HTTP '+res.status);return await res.json();
  }finally{clearTimeout(timer);}
 }
 function lineHas(text,line){return text.split(/\r?\n/).some(x=>x.trim().replace(/\s+/g,' ')===line);}
 function show(value){message.textContent=value;message.hidden=false;}
 async function run(){
  let p;
  try{
   const alert=await json(urlFor(q.get('alert'),'alerts'));p=alert.properties||alert;
   if(!p.event||!p.description||!p.sent)throw Error('Invalid NWS alert');
  }catch(e){status.textContent='The specific NWS alert could not be retrieved. No substitute bulletin is shown.';return;}
  try{
   const awips=p.parameters?.AWIPSidentifier?.[0],wmo=p.parameters?.WMOidentifier?.[0]?.trim().replace(/\s+/g,' '),vtec=p.parameters?.VTEC;
   if(!/^[A-Z0-9]{6}$/.test(awips)||!/^\w{6} [A-Z0-9]{4} \d{6}(?: [A-Z]{3})?$/.test(wmo)||!Array.isArray(vtec)||!vtec.length)throw Error('Incomplete identity');
   const type=awips.slice(0,3),office=awips.slice(3),sent=Date.parse(p.sent);
   if(!Number.isFinite(sent))throw Error('Invalid issuance date');
   const listing=await json(api+'/products/types/'+type+'/locations/'+office);
   if(!Array.isArray(listing['@graph']))throw Error('Invalid product listing');
   const candidates=[...new Set(listing['@graph'].filter(x=>Number.isFinite(Date.parse(x.issuanceTime))&&Math.abs(Date.parse(x.issuanceTime)-sent)<=30*60000).map(x=>x['@id']||x.id).filter(Boolean))];
   if(candidates.length>12)throw Error('Ambiguous product listing');
   const matches=[];
   for(const candidate of candidates){
    const id=String(candidate).startsWith('https://')?candidate:api+'/products/'+encodeURIComponent(candidate);
    const product=await json(urlFor(id,'products')),body=product.productText;
    if(typeof body==='string'&&lineHas(body,wmo)&&lineHas(body,awips)&&vtec.every(v=>body.includes(v)))matches.push(body);
   }
   if(matches.length!==1)throw Error('No unique transmitted product');
   status.textContent='Original transmitted NWS bulletin (matched to the selected alert).';
   show(matches[0]);
  }catch(e){
   // Exact CAP message is still useful and official; explicitly label it, not the transmitted bulletin.
   status.textContent='The original transmitted bulletin could not be uniquely verified. Below is the official NWS alert message and instructions for the selected alert, in readable text.';
   show([p.headline||p.event,p.senderName,p.sent,p.description,p.instruction].filter(Boolean).join('\n\n'));
  }
 }
 run();
})();
