(() => {
  const el = document.querySelector('.status');
  if (!el) return;
  const done = ['paid', 'cancelled'];
  if (done.includes(el.dataset.status)) return;
  setInterval(async () => {
    try {
      const r = await fetch(el.dataset.poll, { cache: 'no-store' });
      if (!r.ok) return;
      const { status } = await r.json();
      if (status !== el.dataset.status) location.reload();
    } catch { /* offline for a moment, try again next tick */ }
  }, 5000);
})();
