if (/^\/demo(?:\/|$)/.test(location.pathname)) {
  void import('./showcase/main');
} else {
  void import('./centralMain');
}

if('serviceWorker' in navigator&&window.isSecureContext&&!/^\/(demo|preview|classic)(\/|$)/.test(location.pathname)){
 window.addEventListener('load',()=>{void navigator.serviceWorker.register('/app/sw.js',{scope:'/app/'}).catch(()=>console.warn('Offline mode unavailable'))});
}
