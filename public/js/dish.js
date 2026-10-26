// Dish detail sheet: photo slider, description, quantity and a call to action.
window.DishSheet = (() => {
  const data = JSON.parse(document.getElementById('menuData').textContent);
  const dlg = document.getElementById('dish');
  const media = dlg.querySelector('.dish-media');
  const slides = dlg.querySelector('.slides');
  const dots = dlg.querySelector('.dots');
  const credit = dlg.querySelector('.credit');
  const prev = dlg.querySelector('.slide-nav--prev');
  const next = dlg.querySelector('.slide-nav--next');
  const stepper = dlg.querySelector('.stepper');
  const out = stepper.querySelector('output');
  const cta = dlg.querySelector('.dish-cta');
  let current = null;
  let qty = 1;
  let opts = {};
  let index = 0;

  const items = data.items;

  function setQty(q) {
    qty = Math.max(opts.allowZero ? 0 : 1, Math.min(20, q));
    stepper.dataset.qty = qty ? qty : 'none';
    out.textContent = qty;
    cta.textContent = opts.label(qty, current);
  }

  function show(i) {
    const n = current.images.length;
    if (!n) return;
    index = (i + n) % n;
    slides.scrollTo({ left: slides.clientWidth * index, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    sync();
  }

  function sync() {
    [...dots.children].forEach((d, i) => d.setAttribute('aria-selected', String(i === index)));
    const img = current.images[index];
    credit.hidden = !img?.credit;
    if (img?.credit) { credit.href = img.credit; credit.textContent = 'Photo: Wikimedia Commons'; }
  }

  slides.addEventListener('scroll', () => {
    const i = Math.round(slides.scrollLeft / Math.max(1, slides.clientWidth));
    if (i !== index) { index = i; sync(); }
  }, { passive: true });
  slides.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
  });
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  stepper.addEventListener('click', (e) => {
    const b = e.target.closest('.step');
    if (b) setQty(qty + (b.classList.contains('step--plus') ? 1 : -1));
  });
  cta.addEventListener('click', () => {
    const it = current; const q = qty;
    dlg.close();
    opts.onConfirm?.(it, q);
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
  });

  function open(id, options) {
    current = items[id];
    if (!current) return;
    opts = options;
    index = 0;
    const imgs = current.images;
    media.hidden = !imgs.length;
    dlg.classList.toggle('has-media', imgs.length > 0);
    slides.innerHTML = '';
    dots.innerHTML = '';
    imgs.forEach((g, i) => {
      const fig = document.createElement('div');
      fig.className = 'slide';
      const img = document.createElement('img');
      img.src = g.url; img.alt = `${current.name}, photo ${i + 1} of ${imgs.length}`;
      img.loading = i ? 'lazy' : 'eager'; img.decoding = 'async';
      img.onerror = () => fig.classList.add('is-broken');
      fig.append(img);
      slides.append(fig);
      if (imgs.length > 1) {
        const d = document.createElement('button');
        d.type = 'button'; d.setAttribute('role', 'tab'); d.setAttribute('aria-label', `Photo ${i + 1}`);
        d.addEventListener('click', () => show(i));
        dots.append(d);
      }
    });
    prev.hidden = next.hidden = imgs.length < 2;
    dlg.querySelector('.dish-cat').textContent = current.category;
    dlg.querySelector('.dish-title').textContent = current.name;
    dlg.querySelector('.dish-price-lg').textContent = `${current.price} MAD`;
    dlg.querySelector('.dish-desc-lg').textContent = current.description;
    dlg.querySelector('.dish-out').hidden = current.available;
    dlg.querySelector('.dish-buy').hidden = !current.available;
    setQty(options.qty ?? 1);
    dlg.showModal();
    slides.scrollLeft = 0;
    sync();
    cta.focus({ preventScroll: true });
  }

  return { open, items };
})();
