// Cache only immutable, content-fingerprinted public assets. Never cache APIs,
// HTML, admin data, shipping labels or customer information.
const cacheName='gpstore-static-'+(self.GP_SW_VERSION||'dev');
const pages=new Set(['/','/index','/index.html','/catalog','/catalog.html','/category','/category.html','/product','/product.html','/cart','/cart.html','/order','/order.html','/offers','/offers.html','/review','/review.html','/tracking','/tracking.html']);
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('gpstore-static-')&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 if(request.mode==='navigate'&&pages.has(url.pathname)){
  event.respondWith(fetch(request).catch(()=>new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GP Store — Offline</title><h1>GP Store</h1><p>You are offline. Reconnect to view the latest products and place orders.</p><p><a href="/">Return to store</a></p></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'"}})));
  return;
 }
 if(!/^\/_static\/(?:assets\/[a-f0-9]{16}-[^/]+|[^/]+-[a-f0-9]{16}\.(?:js|css))$/.test(url.pathname)||request.mode==='navigate')return;
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName).catch(()=>null);
  const cached=await cache?.match(request).catch(()=>null);if(cached)return cached;
  const response=await fetch(request);
  if(response.ok&&response.type==='basic'&&!response.headers.get('Content-Type')?.includes('text/html'))await cache?.put(request,response.clone()).catch(()=>{});
  return response;
 })());
});
