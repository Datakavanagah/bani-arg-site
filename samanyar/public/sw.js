const cacheName='samanyar-app-public-rc12';
const assets=['/app/offline.html','/app/samanyar-192.png','/app/samanyar-512.png','/app/manifest.webmanifest','/app/favicon-32.png','/app/favicon-64.png','/app/apple-touch-icon.png','/app/samanyar-maskable.png','/app/samanyar-192.png?brand=10','/app/samanyar-512.png?brand=10'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('samanyar-app-public-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(!u.pathname.startsWith('/app/'))return;
 if(req.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/app/api/'))return;
 if(req.mode==='navigate')event.respondWith(navigator.onLine===false&&!u.searchParams.has('lanretry')?caches.match('/app/offline.html'):fetch(req,{cache:'no-store'}).catch(()=>caches.match('/app/offline.html')));
 else if(assets.includes(u.pathname))event.respondWith(caches.match(req).then(hit=>hit||fetch(req)));
});

self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('سامان‌یار',{
  body:'اعلان تازه دارید. برای بررسی وارد سامانه شوید.',
  icon:'/app/samanyar-192.png',tag:'samanyar',renotify:true,lang:'fa',dir:'rtl'
 }))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(self.clients.openWindow('/app/desk?alerts=1'))
})
