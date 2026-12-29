// Hält die Website offline bereit. Neue Version: Nummer erhöhen.
const V='lern-7',F=['./','app.js','app.css','config.js','manifest.webmanifest','icon-180.png','b400.woff2','b500.woff2','b600.woff2','c700.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(V).then(async c=>{
    try{const r=await Promise.race([fetch(e.request.url,{cache:'no-cache'}),new Promise((_,n)=>setTimeout(n,4000))]);if(r.ok)c.put(e.request,r.clone());return r}
    catch{return await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?c.match('./'):Response.error())}}))});
