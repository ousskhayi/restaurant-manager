(() => {
  const pick = document.getElementById('tablePick');
  let pending = null; // { id, qty } chosen in the dish sheet

  function openPicker(withDish) {
    pending = withDish;
    pick.querySelector('.pick-hint').textContent = withDish
      ? `We'll add ${withDish.qty} × ${withDish.name} to that table's order. You can still change it before sending.`
      : 'The code is on the card on your table. Scanning it opens the same menu.';
    pick.showModal();
  }

  pick.addEventListener('click', (e) => {
    if (e.target === pick || e.target.closest('[data-close]')) { pick.close(); return; }
    const a = e.target.closest('a.pick');
    if (a && pending) {
      e.preventDefault();
      location.href = `${a.getAttribute('href')}?add=${pending.id}&qty=${pending.qty}`;
    }
  });

  document.querySelectorAll('[data-pick-table]').forEach((b) => b.addEventListener('click', () => openPicker(null)));

  function openDish(id) {
    window.DishSheet.open(id, {
      qty: 1,
      label: (q, it) => `Order at my table, ${q * it.price} MAD`,
      onConfirm: (it, q) => openPicker({ id: it.id, qty: q, name: it.name }),
    });
  }

  document.addEventListener('click', (e) => {
    const row = e.target.closest('.dish-open');
    if (row) { openDish(row.closest('.dish').dataset.id); return; }
    const card = e.target.closest('[data-open]');
    if (card) openDish(card.dataset.open);
  });

  // Highlight the section in view.
  const links = new Map([...document.querySelectorAll('.cats a')].map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      links.forEach((a) => a.classList.remove('is-active'));
      const a = links.get(en.target.id);
      if (a) { a.classList.add('is-active'); a.parentElement.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' }); }
    }
  }, { rootMargin: '-30% 0px -60% 0px' });
  document.querySelectorAll('.cat').forEach((s) => io.observe(s));
})();
