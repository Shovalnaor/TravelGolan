/* Service Worker — אופליין בגולן, שם הקליטה נופלת */
const V='golan-v2-1';
const CORE=['./','./index.html','./styles.css','./app.js','./data.js','./content.js','./manifest.json'];
const CDN=[
 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.min.css',
 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.min.js'
];
self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(V);
    await c.addAll(CORE).catch(()=>{});
    await Promise.all(CDN.map(u=>c.add(u).catch(()=>{})));
    self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys()) if(k!==V) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET') return;
  const u=new URL(r.url);
  // אריחי מפה: מהרשת קודם, ושומר עותק לשימוש אופליין
  if(/basemaps\.cartocdn\.com|tile\./.test(u.hostname)){
    e.respondWith((async()=>{
      try{ const n=await fetch(r); const c=await caches.open(V+'-tiles'); c.put(r,n.clone()); return n; }
      catch(err){ return (await caches.match(r)) || Response.error(); }
    })());
    return;
  }
  // כל השאר: מהמטמון קודם
  e.respondWith((async()=>{
    const hit=await caches.match(r,{ignoreSearch:false});
    if(hit) return hit;
    try{ const n=await fetch(r);
      if(n.ok&&(u.origin===location.origin||/cdnjs|fonts\./.test(u.hostname))){
        const c=await caches.open(V); c.put(r,n.clone());
      }
      return n;
    }catch(err){
      return (await caches.match('./index.html')) || Response.error();
    }
  })());
});
