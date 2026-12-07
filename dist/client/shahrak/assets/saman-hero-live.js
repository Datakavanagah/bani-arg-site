(() => {
  'use strict';
  const hero=document.querySelector('.fukatis-home .aiinv-hero');
  if(!hero)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=false,paused=false;
  hero.classList.add('saman-live-hero');
  const ambient=document.createElement('div');ambient.className='saman-hero-ambient';ambient.setAttribute('aria-hidden','true');hero.prepend(ambient);
  const svg=hero.querySelector('.saman-capacity-visual svg'),path=svg?.querySelector('path');
  if(path){
    const trace=path.cloneNode(false);trace.removeAttribute('id');trace.classList.add('saman-live-trace');svg.append(trace);
    const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('cx','297');dot.setAttribute('cy','10.5');dot.setAttribute('r','2.3');dot.classList.add('saman-live-dot');svg.append(dot);
  }
  const toggle=document.createElement('button');toggle.type='button';toggle.className='saman-motion-toggle';
  const mark=document.createElementNS('http://www.w3.org/2000/svg','svg');mark.setAttribute('viewBox','0 0 16 16');mark.setAttribute('aria-hidden','true');
  const shape=document.createElementNS('http://www.w3.org/2000/svg','path');mark.append(shape);toggle.append(mark);hero.append(toggle);
  function update(){
    hero.classList.toggle('is-live',visible&&!document.hidden&&!motion.matches&&!paused);
    toggle.hidden=motion.matches;
    toggle.setAttribute('aria-pressed',String(paused));
    const label=paused?'ادامه حرکت این بخش':'توقف حرکت این بخش';toggle.setAttribute('aria-label',label);toggle.title=label;
    shape.setAttribute('d',paused?'M5 3 13 8 5 13Z':'M4 3h3v10H4Zm5 0h3v10H9Z');
  }
  toggle.addEventListener('click',()=>{paused=!paused;update();});
  document.addEventListener('visibilitychange',update);
  motion.addEventListener('change',update);
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;update();},{threshold:.08});observer.observe(hero);
  }else{visible=true;}
  window.addEventListener('beforeprint',()=>hero.classList.remove('is-live'));
  window.addEventListener('afterprint',update);
  window.addEventListener('pageshow',update);
  update();
})();
