(function () {
  'use strict';
  var current = null, previewActive = false;
  function safeLogo(value) {
    var url = String(value || '').trim();
    return /^(\/api\/fukatis\/site-logo(?:\?|$)|\/assets\/bani-arg-logo\.png$|https:\/\/)/i.test(url) ? url : '';
  }
  function apply(config) {
    if (!config || typeof config !== 'object') return;
    current = config;
    var a = config.appearance || {}, root = document.documentElement;
    var map = {primary:'--ui-accent',primary_dark:'--ui-accent-dark',accent:'--ui-cyan',navy:'--ui-navy',canvas:'--ui-canvas',surface:'--ui-paper',muted:'--ui-muted',text:'--site-text'};
    var aliases = {primary:'--blue',accent:'--saman-accent',navy:'--site-navy',canvas:'--paper',muted:'--muted',text:'--ink'};
    Object.keys(map).forEach(function (key) {
      if (!/^#[0-9a-f]{6}$/i.test(a[key] || '')) return;
      [root,document.body].forEach(function(node){ node.style.setProperty(map[key],a[key]); if(aliases[key])node.style.setProperty(aliases[key],a[key]); });
    });
    document.body.dataset.samanTheme = 'true';
    if (Number.isFinite(Number(a.radius))) root.style.setProperty('--site-radius',Math.max(6,Math.min(30,Number(a.radius)))+'px');
    if (Number.isFinite(Number(a.container))) root.style.setProperty('--site-container',Math.max(960,Math.min(1440,Number(a.container)))+'px');
    if (Number.isFinite(Number(a.font_scale))) root.style.setProperty('--site-font-scale',Math.max(90,Math.min(115,Number(a.font_scale)))/100);
    document.querySelectorAll('.aiinv-wrap').forEach(function(w){ if(a.container)w.style.maxWidth='var(--site-container)'; });
    var logo = safeLogo(a.logo_url);
    document.querySelectorAll('.aiinv-logo').forEach(function (node) {
      if (!logo) return;
      node.style.backgroundImage='url("'+logo.replace(/["\\]/g,'')+'")';
      node.style.backgroundSize='contain'; node.style.backgroundPosition='center'; node.style.backgroundRepeat='no-repeat';
    });
    document.querySelectorAll('.saman-footer-brand img,.saman-portal-brand-link img').forEach(function(node){if(logo)node.src=logo;});
    var content = config.content || {};
    document.querySelectorAll('[data-site-key]').forEach(function(node){var key=node.dataset.siteKey;if(typeof content[key]==='string'&&content[key])(node.querySelector?.('.saman-link-label')||node).textContent=content[key];});
    var visibility = config.visibility || {};
    document.querySelectorAll('[data-site-section]').forEach(function(node){node.hidden=visibility[node.dataset.siteSection]===false;});
    var anchor=document.querySelector('.aiinv-hero'), order=Array.isArray(config.home_order)?config.home_order:[];
    if(anchor)order.forEach(function(name){if(!['guide','trust','workflow'].includes(name))return;var section=document.querySelector('[data-site-section="'+name+'"]');if(section){anchor.insertAdjacentElement('afterend',section);anchor=section;}});
  }
  function ready(){if(window.parent!==window)window.parent.postMessage({type:'fukatis-customizer-ready'},location.origin);}
  window.addEventListener('message',function(event){
    if(event.origin!==location.origin||event.source!==window.parent||window.parent===window||event.data?.type!=='fukatis-customizer-preview')return;
    if(!event.data.config||typeof event.data.config!=='object')return;
    previewActive=true;apply(event.data.config);
  });
  fetch('/api/fukatis/site-config').then(function(response){return response.json();}).then(function(data){if(data.ok&&!previewActive)apply(data.config);}).catch(function(){}).finally(ready);
  window.FukatisSiteConfig={apply:apply,get:function(){return current;}};
})();

if(String(location.pathname||'').startsWith('/shahrak/')&&!location.pathname.startsWith('/shahrak/admin')&&!location.pathname.startsWith('/shahrak/customizer')){const css=document.createElement('link');css.rel='stylesheet';css.href='/shahrak/assets/saman-help.css?v=3';document.head.append(css);const script=document.createElement('script');script.src='/shahrak/assets/saman-help.js?v=20261215-1';script.defer=true;document.body.append(script);}
