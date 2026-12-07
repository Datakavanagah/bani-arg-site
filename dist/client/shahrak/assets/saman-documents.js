(() => {
  const search = document.querySelector('#saman-document-search');
  if (!search) return;
  const cards = [...document.querySelectorAll('.saman-news-card')];
  const buttons = [...document.querySelectorAll('[data-document-filter]')];
  const result = document.querySelector('.saman-document-result');
  const normalize = value => String(value).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').toLowerCase();
  let filter = 'all';
  function update() {
    const query = normalize(search.value.trim());
    let count = 0;
    cards.forEach(card => {
      const isVideo = Boolean(card.querySelector('video'));
      const hasImage = Boolean(card.querySelector('img'));
      const matches = (filter === 'all' || (filter === 'video' && isVideo) || (filter === 'image' && hasImage && !isVideo)) && normalize(card.textContent).includes(query);
      card.hidden = !matches;
      if (matches) count++;
      else card.querySelectorAll('video').forEach(video => video.pause());
    });
    result.textContent = count ? `${new Intl.NumberFormat('fa-IR').format(count)} گزارش در دسترس` : 'گزارشی با این مشخصات پیدا نشد؛ عبارت یا فیلتر را تغییر دهید.';
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    filter = button.dataset.documentFilter;
    buttons.forEach(item => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    update();
  }));
  search.addEventListener('input', update);
  document.querySelectorAll('[data-document-preset]').forEach(link => link.addEventListener('click', () => {
    search.value = '';
    buttons.find(button => button.dataset.documentFilter === link.dataset.documentPreset)?.click();
  }));
  update();
})();
