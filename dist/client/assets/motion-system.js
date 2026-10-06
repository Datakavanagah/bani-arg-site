(function(){
  var root=document.documentElement;
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('motion-ready');

  var progress=document.querySelector('.motion-progress,.site-progress,.fukatis-scroll-progress');
  if(progress)progress.classList.add('motion-progress');
  else{progress=document.createElement('div');progress.className='motion-progress';progress.setAttribute('aria-hidden','true');progress.innerHTML='<i></i>';document.body.prepend(progress)}
  var progressBar=document.querySelector('.motion-progress>i');
  var topBar=document.querySelector('.site-header,.aiinv-top');
  if(topBar)topBar.classList.add('motion-top');

  var selectors=['.section','.aiinv-hero','.aiinv-panel','.aiinv-guide','.aiinv-card','.aiinv-trust-card','.aiinv-dashboard-hero','.aiinv-admin-item','.aiinv-doc-card','.aiinv-user-card','.aiinv-chat-card','.principles article','.domain-card','.project-card','.insight-card','.org-grid article','.contact-options>*','.hero-stats>div'];
  var enhanced=new WeakSet();
  var revealObserver=!reduce&&'IntersectionObserver'in window?new IntersectionObserver(function(entries){entries.forEach(function(entry){if(!entry.isIntersecting)return;entry.target.classList.add('motion-in');var heading=entry.target.querySelector('.motion-heading');if(heading)heading.classList.add('motion-line-in');revealObserver.unobserve(entry.target)})},{threshold:.1,rootMargin:'0px 0px -5%'}):null;

  function enhance(scope){
    var base=scope||document;var nodes=Array.from(base.querySelectorAll(selectors.join(',')));if(base.matches&&base.matches(selectors.join(',')))nodes.unshift(base);
    nodes.forEach(function(el,index){
      if(enhanced.has(el))return;enhanced.add(el);
      el.classList.add('motion-reveal');
      if(index%5===1)el.classList.add('motion-from-start');else if(index%5===3)el.classList.add('motion-from-end');else if(index%5===4)el.classList.add('motion-scale');
      el.style.setProperty('--motion-delay',Math.min(index%6,5)*65+'ms');
      if(revealObserver)revealObserver.observe(el);else el.classList.add('motion-in');
    });
    (scope||document).querySelectorAll('h2,.section-heading h2,.section-intro h2,.aiinv-panel>h3,.aiinv-card-head h3').forEach(function(h){h.classList.add('motion-heading')});
    (scope||document).querySelectorAll('.project-card,.domain-card,.insight-card,.org-grid article,.aiinv-card,.aiinv-trust-card,.aiinv-guide-item,.aiinv-panel').forEach(function(card){
      card.classList.add('motion-surface');
      if(!card.querySelector(':scope > .motion-glint')){var glint=document.createElement('i');glint.className='motion-glint';glint.setAttribute('aria-hidden','true');card.appendChild(glint)}
    });
    (scope||document).querySelectorAll('.button,.filter-button,.nav-cta,.aiinv-btn,button[type="submit"]').forEach(function(button){
      button.classList.add('motion-button');
      if(!button.querySelector(':scope > .motion-glint')){var glint=document.createElement('i');glint.className='motion-glint';glint.setAttribute('aria-hidden','true');button.appendChild(glint)}
    });
    (scope||document).querySelectorAll('.section,.aiinv-hero,.aiinv-panel').forEach(function(section){section.classList.add('motion-section')});
  }
  enhance(document);
  new MutationObserver(function(records){records.forEach(function(record){record.addedNodes.forEach(function(node){if(node.nodeType===1)enhance(node)})})}).observe(document.body,{childList:true,subtree:true});

  var sectionObserver=!reduce&&'IntersectionObserver'in window?new IntersectionObserver(function(entries){entries.forEach(function(entry){entry.target.classList.toggle('motion-section-active',entry.isIntersecting)})},{threshold:.18}):null;
  document.querySelectorAll('.motion-section').forEach(function(section){if(sectionObserver)sectionObserver.observe(section);else section.classList.add('motion-section-active')});

  var ticking=false;
  function syncScroll(){
    var available=document.documentElement.scrollHeight-innerHeight;
    if(progressBar)progressBar.style.transform='scaleX('+(available>0?Math.min(1,scrollY/available):0)+')';
    ticking=false;
  }
  addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(syncScroll)}},{passive:true});syncScroll();

  if(!reduce&&matchMedia('(pointer:fine)').matches){
    var ambient=document.createElement('div');ambient.className='motion-ambient';ambient.setAttribute('aria-hidden','true');document.body.appendChild(ambient);
    var x=innerWidth/2,y=innerHeight/2,tx=x,ty=y;
    addEventListener('pointermove',function(event){tx=event.clientX;ty=event.clientY},{passive:true});
    (function move(){x+=(tx-x)*.1;y+=(ty-y)*.1;ambient.style.transform='translate3d('+x+'px,'+y+'px,0)';requestAnimationFrame(move)})();
    document.querySelectorAll('.motion-surface').forEach(function(card){
      if(document.body.classList.contains('registration-page'))return;
      card.addEventListener('pointermove',function(event){var rect=card.getBoundingClientRect();var px=(event.clientX-rect.left)/rect.width;var py=(event.clientY-rect.top)/rect.height;card.style.transform='perspective(1000px) rotateX('+((.5-py)*3.5)+'deg) rotateY('+((px-.5)*4.5)+'deg) translateY(-6px)'});
      card.addEventListener('pointerleave',function(){card.style.transform=''})
    })
  }

  setTimeout(function(){document.querySelectorAll('.motion-reveal:not(.motion-in)').forEach(function(el){var r=el.getBoundingClientRect();if(r.top<innerHeight*1.1)el.classList.add('motion-in')})},1200);
})();
