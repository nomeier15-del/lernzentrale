// Hält die Website offline bereit. Neue Version: Nummer erhöhen.
const V='lern-19',F=['./','app.js?v=19','app.css?v=19','config.js','manifest.webmanifest','icon-180.png','b400.woff2','b500.woff2','b600.woff2','c700.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='py-1').map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  // Python (12 MB) wird erst beim ersten Ausführen geladen und bleibt dann gespeichert
  if(/\/py\/(?!worker)/.test(u.pathname))return e.respondWith(caches.open('py-1').then(async c=>{const h=await c.match(e.request);if(h)return h;const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}));
  e.respondWith(caches.open(V).then(async c=>{
    try{const r=await Promise.race([fetch(e.request.url,{cache:'no-cache'}),new Promise((_,n)=>setTimeout(n,4000))]);if(r.ok)c.put(e.request,r.clone());return r}
    catch{return await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?c.match('./'):Response.error())}}))});
