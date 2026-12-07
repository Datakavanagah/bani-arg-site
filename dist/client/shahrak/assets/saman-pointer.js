(() => {
  'use strict';
  const allowed=matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  if(!allowed.matches)return;
  const cards=document.querySelectorAll('.fukatis-home .aiinv-trust-card,.fukatis-home #aiinv-start .aiinv-card,.saman-editorial-notes>a,.saman-workspace:not(.saman-management):not(.saman-register) .aiinv-card');
  cards.forEach(card=>{
    const glow=document.createElement('span');glow.className='saman-pointer-light';glow.setAttribute('aria-hidden','true');card.append(glow);card.classList.add('saman-pointer-card');
    let frame=0,rect=null,x=0,y=0;
    function clear(){if(frame)cancelAnimationFrame(frame);frame=0;rect=null;card.classList.remove('is-pointer-active');}
    card.addEventListener('pointerenter',event=>{if(!allowed.matches||event.pointerType==='touch')return;rect=card.getBoundingClientRect();card.classList.add('is-pointer-active');});
    card.addEventListener('pointermove',event=>{
      if(!rect||!allowed.matches)return;
      x=Math.max(0,Math.min(rect.width,event.clientX-rect.left));y=Math.max(0,Math.min(rect.height,event.clientY-rect.top));
      if(!frame)frame=requestAnimationFrame(()=>{card.style.setProperty('--saman-pointer-x',x+'px');card.style.setProperty('--saman-pointer-y',y+'px');frame=0;});
    },{passive:true});
    card.addEventListener('pointerleave',clear);card.addEventListener('pointercancel',clear);
    allowed.addEventListener('change',clear);window.addEventListener('blur',clear);
  });
})();
