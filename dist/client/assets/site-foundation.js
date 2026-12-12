// Same official image and hostname verification destination as zibal-trust-v4.js.
// No duplicate remote script, and no third-party executable code in account pages.
(() => {
  if(document.querySelector('#zibal,#zibal-trust-badge'))return;
  const badge=document.createElement('div');badge.id='zibal';badge.className='bani-zibal-seal';
  const link=document.createElement('a');link.id='zibal-trust-badge';
  link.href='https://gateway.zibal.ir/trustMe/'+encodeURIComponent(location.hostname);
  link.target='_blank';link.rel='noopener';link.referrerPolicy='origin';
  link.setAttribute('aria-label','استعلام نشان پرداخت آنلاین زیبال');
  const img=new Image(90,120);img.src='https://zibal.ir/trust/assets/1.png';img.alt='پرداخت آنلاین زیبال';img.loading='lazy';img.decoding='async';img.referrerPolicy='origin';
  link.append(img);badge.append(link);
  const label=document.createElement('small');label.textContent='استعلام اعتبار پرداخت آنلاین';badge.append(label);
  let footer=document.querySelector('footer');
  if(!footer){footer=document.createElement('footer');footer.className='bani-verification-footer';document.body.append(footer);}
  footer.append(badge);
})();
