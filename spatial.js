/* WGS84 geographic predicates for local, non-antimeridian geometries. */
"use strict";
const BasinSpatial=(()=>{
  function box(r){let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;for(const p of r){x=Math.min(x,p[0]);y=Math.min(y,p[1]);X=Math.max(X,p[0]);Y=Math.max(Y,p[1])}return [x,y,X,Y]}
  const overlaps=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const on=(a,b,p)=>Math.abs(cross(a,b,p))<1e-12&&p[0]>=Math.min(a[0],b[0])-1e-10&&p[0]<=Math.max(a[0],b[0])+1e-10&&p[1]>=Math.min(a[1],b[1])-1e-10&&p[1]<=Math.max(a[1],b[1])+1e-10;
  function seg(a,b,c,d){if(!overlaps(box([a,b]),box([c,d])))return false;let u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),z=cross(c,d,b);return ((u>0&&v<0||u<0&&v>0)&&(w>0&&z<0||w<0&&z>0))||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)}
  function inRing(p,r){let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[j],b=r[i];if(on(a,b,p))return 2;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit?1:0}
  function inPoly(p,poly){const a=inRing(p,poly[0]);if(a===2)return true;if(!a)return false;for(const h of poly.slice(1)){let b=inRing(p,h);if(b===2)return true;if(b===1)return false}return true}
  function polygons(g){if(g?.type==="Polygon")return [g.coordinates];if(g?.type==="MultiPolygon")return g.coordinates;return null}
  function polyHit(a,b){if(!overlaps(box(a[0]),box(b[0])))return false;if(inPoly(a[0][0],b)||inPoly(b[0][0],a))return true;for(const ar of a)for(const br of b){if(!overlaps(box(ar),box(br)))continue;for(let i=1;i<ar.length;i++)for(let j=1;j<br.length;j++)if(seg(ar[i-1],ar[i],br[j-1],br[j]))return true}return false}
  function compile(g){const ps=polygons(g);if(!ps||!ps.length||!ps.every(p=>p[0]?.length>=4))throw Error("Boundary invalid");const bbox=box(ps.flatMap(p=>p[0]));return {bbox,point(p){return Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite)&&overlaps(bbox,[p[0],p[1],p[0],p[1]])&&ps.some(a=>inPoly(p,a))},intersects(g){if(g?.type==="Point")return this.point(g.coordinates);const p=polygons(g);if(!p||!p.length||!p.every(a=>a[0]?.length>=4))return null;return ps.some(a=>p.some(b=>polyHit(a,b)))}}}
  return {compile};
})();
