(() => {
  const menu = document.querySelector('.menu');
  const token = menu.dataset.token;
  const cart = new Map(); // id -> { name, price, qty }
  const bar = document.querySelector('.cartbar');
  const dialog = document.getElementById('review');
  const form = document.getElementById('reviewForm');
  const errorEl = form.querySelector('.form-error');
  const sendBtn = document.getElementById('sendOrder');

  const fmt = (n) => `${n.toLocaleString('fr-MA')} MAD`;
  const totals = () => [...cart.values()].reduce((a, l) => ({ n: a.n + l.qty, sum: a.sum + l.qty * l.price }), { n: 0, sum: 0 });

  function setQty(li, qty) {
    const id = li.dataset.id;
    qty = Math.max(0, Math.min(20, qty));
    if (qty) cart.set(id, { name: li.dataset.name, price: Number(li.dataset.price), qty });
    else cart.delete(id);
    const st = li.querySelector('.stepper');
    st.dataset.qty = qty;
    st.querySelector('output').textContent = qty;
    li.classList.toggle('is-picked', qty > 0);
    render();
  }

  function render() {
    const { n, sum } = totals();
    bar.hidden = n === 0;
    bar.querySelector('.cartbar-count').textContent = `${n} item${n === 1 ? '' : 's'}`;
    bar.querySelector('.cartbar-total').textContent = fmt(sum);
    const list = form.querySelector('.review-lines');
    list.innerHTML = '';
    for (const [id, l] of cart) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="q"></span><span class="n"></span><span class="p"></span>`;
      li.querySelector('.q').textContent = l.qty;
      li.querySelector('.n').textContent = l.name;
      li.querySelector('.p').textContent = fmt(l.qty * l.price);
      li.dataset.id = id;
      list.append(li);
    }
    form.querySelector('.review-total strong').textContent = fmt(sum);
    if (!n && dialog.open) dialog.close();
  }

  const rowFor = (id) => document.querySelector(`.dish[data-id="${id}"]`);

  menu.addEventListener('click', (e) => {
    const opener = e.target.closest('.dish-open');
    if (opener) {
      const li = opener.closest('.dish');
      const inCart = cart.get(li.dataset.id)?.qty || 0;
      window.DishSheet.open(li.dataset.id, {
        qty: inCart || 1,
        allowZero: inCart > 0,
        label: (q, it) => (inCart ? (q ? `Update order, ${fmt(q * it.price)}` : 'Remove from order') : `Add to order, ${fmt(q * it.price)}`),
        onConfirm: (it, q) => setQty(rowFor(it.id), q),
      });
      return;
    }
    const btn = e.target.closest('.step');
    if (!btn) return;
    const li = btn.closest('.dish');
    const cur = cart.get(li.dataset.id)?.qty || 0;
    setQty(li, cur + (btn.classList.contains('step--plus') ? 1 : -1));
  });

  document.getElementById('openReview').addEventListener('click', () => {
    errorEl.hidden = true;
    dialog.showModal();
  });

  form.addEventListener('submit', async (e) => {
    if (e.submitter?.value !== 'send') return;
    e.preventDefault();
    sendBtn.disabled = true;
    sendBtn.textContent = 'Sending...';
    errorEl.hidden = true;
    try {
      const r = await fetch(`/api/t/${encodeURIComponent(token)}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [...cart].map(([id, l]) => ({ id: Number(id), qty: l.qty })),
          note: form.elements.note.value,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || 'The order did not go through. Try again.');
      location.href = data.url;
    } catch (err) {
      errorEl.textContent = err.message === 'Failed to fetch' ? 'No connection. Check your signal and send again.' : err.message;
      errorEl.hidden = false;
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send order to the kitchen';
    }
  });

  // Coming from the home page with a dish already chosen.
  const params = new URLSearchParams(location.search);
  if (params.has('add')) {
    const li = rowFor(params.get('add'));
    if (li && li.querySelector('.stepper')) {
      setQty(li, Number(params.get('qty')) || 1);
      li.scrollIntoView({ block: 'center' });
    }
    history.replaceState(null, '', location.pathname);
  }

  // Highlight the section in view.
  const links = new Map([...document.querySelectorAll('.cats a')].map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      links.forEach((a) => a.classList.remove('is-active'));
      const a = links.get(en.target.id);
      if (a) { a.classList.add('is-active'); a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }
  }, { rootMargin: '-30% 0px -60% 0px' });
  document.querySelectorAll('.cat').forEach((s) => io.observe(s));
})();
