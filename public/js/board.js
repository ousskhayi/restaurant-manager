(() => {
  const head = document.querySelector('.board-head');
  const meId = Number(head.dataset.me);
  const segBtns = [...document.querySelectorAll('.seg button')];
  const soundBox = document.getElementById('sound');
  let scope = segBtns.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.scope || 'all';
  let seen = null; // ids seen on the previous refresh
  let busy = false;

  try { scope = localStorage.getItem('board.scope') || scope; soundBox.checked = localStorage.getItem('board.sound') === '1'; } catch {}
  const syncSeg = () => segBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scope === scope)));
  syncSeg();

  segBtns.forEach((b) => b.addEventListener('click', () => {
    scope = b.dataset.scope; syncSeg(); seen = null;
    try { localStorage.setItem('board.scope', scope); } catch {}
    refresh();
  }));
  soundBox.addEventListener('change', () => { try { localStorage.setItem('board.sound', soundBox.checked ? '1' : '0'); } catch {} });

  function ding() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18].forEach((t, i) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = i ? 1046 : 784; o.type = 'sine';
        g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.35);
        o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.4);
      });
    } catch {}
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ago = (ms) => { const m = Math.floor(ms / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`; };

  function ticket(o, now, fresh) {
    const waited = now - o.createdAt;
    const late = o.status !== 'served' && waited > 20 * 60000;
    const el = document.createElement('article');
    el.className = `ticket${o.agentId === meId ? ' is-mine' : ''}${fresh ? ' is-fresh' : ''}`;
    el.innerHTML = `
      <div class="t-top">
        <div class="t-table">${esc(o.table)}</div>
        <div class="t-when"><b class="${late ? 'late' : ''}">${ago(waited)}</b>#${o.id} at ${esc(o.time)}</div>
      </div>
      <p class="t-where">${esc(o.zone)}${o.description ? ', ' + esc(o.description.charAt(0).toLowerCase() + o.description.slice(1)) : ''}</p>
      <ul class="t-lines">${o.lines.map((l) => `<li><b>${l.qty}</b><span>${esc(l.name)}</span></li>`).join('')}</ul>
      ${o.note ? `<p class="t-note">${esc(o.note)}</p>` : ''}
      <div class="t-foot"><span>${o.agent ? esc(o.agent) : 'Unassigned, first to act takes it'}</span><strong>${o.total} MAD</strong></div>
      <div class="t-actions">
        ${o.next ? `<button class="btn btn--primary" data-act="${o.next}">${esc(o.action)}</button>` : ''}
        <a class="btn" href="/staff/orders/${o.id}/print?copy=${o.status === 'served' ? 'bill' : 'kitchen'}&auto=1" target="_blank" rel="noopener">${o.status === 'served' ? 'Print bill' : 'Print ticket'}</a>
        ${['new', 'preparing'].includes(o.status) ? '<button class="link link--danger" data-act="cancelled">Cancel</button>' : ''}
      </div>`;
    el.dataset.id = o.id;
    return el;
  }

  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      const r = await fetch(`/api/staff/orders?scope=${scope}`, { cache: 'no-store' });
      if (r.status === 401) { location.href = '/login'; return; }
      const data = await r.json();
      const ids = new Set(data.orders.map((o) => o.id));
      const fresh = seen ? data.orders.filter((o) => !seen.has(o.id) && o.status === 'new') : [];
      for (const col of document.querySelectorAll('.col')) {
        const list = col.querySelector('.col-list');
        const mine = data.orders.filter((o) => o.status === col.dataset.col);
        col.querySelector('.col-n').textContent = mine.length;
        list.replaceChildren(...mine.map((o) => ticket(o, data.now, fresh.includes(o))));
        if (!mine.length) list.innerHTML = `<p class="col-empty">${{ new: 'No new orders. They appear here as soon as a table sends one.', preparing: 'Nothing in the kitchen.', served: 'No tables waiting to pay.' }[col.dataset.col]}</p>`;
      }
      document.getElementById('onshift').innerHTML = 'On shift now: ' + data.onShift
        .map((s) => `${esc(s.zone)} <strong>${esc(s.agent ? s.agent.split(' ')[0] : 'nobody')}</strong>`).join(', ');
      if (fresh.length && soundBox.checked) ding();
      document.title = `${data.orders.filter((o) => o.status === 'new').length ? `(${data.orders.filter((o) => o.status === 'new').length}) ` : ''}Board | Riad Zellij`;
      seen = ids;
    } catch { /* keep the last view; next tick retries */ }
    finally { busy = false; }
  }

  document.querySelector('.board').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const status = btn.dataset.act;
    if (status === 'cancelled' && !confirm('Cancel this order?')) return;
    const id = btn.closest('.ticket').dataset.id;
    btn.disabled = true;
    const r = await fetch(`/api/staff/orders/${id}/status`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
    });
    if (!r.ok) { const d = await r.json().catch(() => ({})); alert(d.error || 'That did not save. Try again.'); }
    refresh();
  });

  refresh();
  setInterval(refresh, 4000);
})();
