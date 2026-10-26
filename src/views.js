import { asset } from './assets.js';
import { h, mad, fmtTime, fmtDate, fmtDateTime, RESTAURANT, STATUS_LABEL, ACTION_LABEL } from './lib.js';

const FONTS = '<link rel="preload" href="/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>';

export function page({ title, body, bodyClass = '', scripts = [] }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0E4D3C">
<title>${h(title)}</title>
<link rel="icon" href="${asset('/favicon.svg')}" type="image/svg+xml">
${FONTS}
<link rel="stylesheet" href="${asset('/css/app.css')}">
</head>
<body class="${bodyClass}">
${body}
${scripts.map((s) => `<script src="${asset(s)}" defer></script>`).join('\n')}
</body>
</html>`;
}

const STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14"/><rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)"/></svg>';

/* ---------- Public pages ---------- */

const lcFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// Menu data for the client scripts, safe to inline in a <script> tag.
function menuJson(categories) {
  const items = {};
  for (const c of categories) {
    for (const it of c.items) {
      items[it.id] = { id: it.id, name: it.name, description: it.description || '', price: it.price, available: it.available, category: c.name, images: it.images };
    }
  }
  return `<script type="application/json" id="menuData">${JSON.stringify({ items }).replace(/</g, '\\u003c')}</script>`;
}

function dishRow(it, mode) {
  const cover = it.images[0];
  return `
    <li class="dish${it.available ? '' : ' is-out'}${cover ? ' has-thumb' : ''}" id="dish-${it.id}" data-id="${it.id}" data-name="${h(it.name)}" data-price="${it.price}">
      <button type="button" class="dish-open" aria-label="${h(it.name)}, see photos and details">
        ${cover ? `<img class="dish-thumb" src="${h(cover.url)}" alt="" loading="lazy" decoding="async" onerror="this.closest('.dish').classList.remove('has-thumb');this.remove()">` : ''}
        <span class="dish-text">
          <span class="dish-name">${h(it.name)}</span>
          ${it.description ? `<span class="dish-desc">${h(it.description)}</span>` : ''}
          ${it.images.length > 1 ? `<span class="dish-photos">${it.images.length} photos</span>` : ''}
        </span>
      </button>
      <div class="dish-side">
        <span class="price">${it.price}</span>
        ${!it.available ? '<span class="out">Sold out today</span>' : mode === 'table' ? `<div class="stepper" data-qty="0">
          <button type="button" class="step step--minus" aria-label="Remove one ${h(it.name)}">&minus;</button>
          <output aria-live="polite">0</output>
          <button type="button" class="step step--plus" aria-label="Add one ${h(it.name)}">+</button>
        </div>` : ''}
      </div>
    </li>`;
}

function menuSections(categories, mode) {
  return categories.map((c) => `
<section class="cat" id="cat-${c.id}">
  <h2>${h(c.name)}</h2>
  <ul class="dishes">${c.items.map((it) => dishRow(it, mode)).join('')}</ul>
</section>`).join('');
}

const catNav = (categories) => `<nav class="cats" aria-label="Menu sections">${categories.map((c) => `<a href="#cat-${c.id}">${h(c.name)}</a>`).join('')}</nav>`;

const dishDialog = () => `
<dialog class="sheet dish-sheet" id="dish" aria-labelledby="dishName">
  <button type="button" class="sheet-x" data-close aria-label="Close">&times;</button>
  <div class="dish-media" hidden>
    <div class="slides" tabindex="0" aria-label="Photos of this dish"></div>
    <button type="button" class="slide-nav slide-nav--prev" aria-label="Previous photo">&lsaquo;</button>
    <button type="button" class="slide-nav slide-nav--next" aria-label="Next photo">&rsaquo;</button>
    <div class="dots" role="tablist" aria-label="Choose a photo"></div>
    <a class="credit" target="_blank" rel="noopener">Photo credit</a>
  </div>
  <div class="dish-band" aria-hidden="true"></div>
  <div class="sheet-inner">
    <p class="dish-cat"></p>
    <h2 id="dishName" class="dish-title"></h2>
    <p class="dish-price-lg"></p>
    <p class="dish-desc-lg"></p>
    <p class="out dish-out" hidden>Sold out today. Ask your waiter what we suggest instead.</p>
    <div class="dish-buy">
      <div class="stepper stepper--lg" data-qty="1">
        <button type="button" class="step step--minus" aria-label="One less">&minus;</button>
        <output aria-live="polite">1</output>
        <button type="button" class="step step--plus" aria-label="One more">+</button>
      </div>
      <button type="button" class="btn btn--primary dish-cta">Add to order</button>
    </div>
  </div>
</dialog>`;

export function homePage({ categories, popular, tables, hero }) {
  const zones = [...new Set(tables.map((t) => t.zone))];
  return page({
    title: `${RESTAURANT.name} | Moroccan kitchen in Casablanca`,
    bodyClass: 'home',
    scripts: ['/js/dish.js', '/js/home.js'],
    body: `
<header class="site-head">
  <a class="brand brand--ink" href="/">${STAR}<span>${h(RESTAURANT.name)}</span></a>
  <nav class="site-nav" aria-label="Site">
    <a href="#menu">Menu</a>
    <a href="#visit">Visit us</a>
    <a href="/login">Staff</a>
  </nav>
</header>

<section class="hero">
  <div class="hero-text">
    <h1 class="hero-title">Slow-cooked tagines, warm khobz and mint tea poured from high.</h1>
    <p class="hero-lede">Moroccan home cooking in the centre of Casablanca. Sit at any table, scan its code and order from your phone. Your waiter brings everything over.</p>
    <div class="hero-actions">
      <a class="btn btn--primary btn--lg" href="#menu">See the menu</a>
      <button type="button" class="btn btn--lg" data-pick-table>Order at my table</button>
    </div>
    <dl class="hero-facts">
      <div><dt>Open</dt><dd>Every day, 12:00 to 23:30</dd></div>
      <div><dt>Find us</dt><dd>${h(RESTAURANT.address)}</dd></div>
    </dl>
  </div>
  <figure class="hero-arch">
    <div class="arch-tiles" aria-hidden="true"></div>
    <div class="arch-frame"><img src="${h(hero.url)}" alt="Moroccan dishes served on a table" fetchpriority="high"></div>
    <figcaption><a href="${h(hero.credit)}" target="_blank" rel="noopener">Photo: Wikimedia Commons</a></figcaption>
  </figure>
</section>

${popular.length ? `
<section class="popular" aria-labelledby="popTitle">
  <h2 id="popTitle" class="h-section">Most ordered this week</h2>
  <ul class="pop-list">
    ${popular.map((it) => `
    <li><button type="button" class="pop-card" data-open="${it.id}">
      ${it.images[0] ? `<img src="${h(it.images[0].url)}" alt="" loading="lazy" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'pop-tile'}))">` : '<span class="pop-tile"></span>'}
      <span class="pop-name">${h(it.name)}</span>
      <span class="pop-meta">${h(it.category)}<b>${it.price} MAD</b></span>
    </button></li>`).join('')}
  </ul>
</section>` : ''}

<div id="menu" class="menu-anchor"></div>
${catNav(categories)}
<main class="menu menu--home">
  <p class="menu-hint">Tap a dish for photos and details. To order, choose your table or scan the code on it.</p>
  ${menuSections(categories, 'home')}
</main>

<footer class="site-foot" id="visit">
  <div class="zellige-strip" aria-hidden="true"></div>
  <div class="foot-grid">
    <div><h2>${h(RESTAURANT.name)}</h2><p>${h(RESTAURANT.address)}</p><p><a href="tel:${h(RESTAURANT.phone.replace(/\s/g, ''))}">${h(RESTAURANT.phone)}</a></p></div>
    <div><h3>Opening hours</h3><p>Lunch 12:00 to 15:30</p><p>Dinner 19:00 to 23:30</p><p>Every day, terrace when the weather allows</p></div>
    <div><h3>Working here?</h3><p><a href="/login">Staff sign in</a></p></div>
  </div>
</footer>

${dishDialog()}
<dialog class="sheet" id="tablePick" aria-labelledby="pickTitle">
  <div class="sheet-inner">
    <div class="sheet-top">
      <h2 id="pickTitle">Which table are you at?</h2>
      <button type="button" class="link" data-close>Cancel</button>
    </div>
    <p class="muted pick-hint">The code is on the card on your table. Scanning it opens the same menu.</p>
    ${zones.map((z) => `
    <h3 class="pick-zone">${h(z)}</h3>
    <div class="pick-grid">
      ${tables.filter((t) => t.zone === z).map((t) => `<a class="pick" href="/t/${h(t.token)}"><b>${h(t.code)}</b><small>${h(t.description || '')}</small></a>`).join('')}
    </div>`).join('')}
  </div>
</dialog>
${menuJson(categories)}`,
  });
}

export function guestMenuPage({ table, categories }) {
  return page({
    title: `Table ${table.code} | ${RESTAURANT.name}`,
    bodyClass: 'guest',
    scripts: ['/js/dish.js', '/js/guest.js'],
    body: `
<header class="plaque-head">
  <div class="zellige" aria-hidden="true"></div>
  <div class="plaque">
    <p class="plaque-rest"><a href="/">${h(RESTAURANT.name)}</a></p>
    <h1 class="plaque-code"><span class="plaque-label">Table</span> ${h(table.code)}</h1>
    <p class="plaque-where"><strong>${h(table.zone)}</strong>${table.description ? `, ${h(lcFirst(table.description))}` : ''}</p>
  </div>
</header>
${catNav(categories)}
<main class="menu" data-token="${h(table.token)}" data-table="${h(table.code)}">
  <p class="menu-hint">Prices in dirhams, service included. Tap a dish for photos, then send the order. Your waiter brings it to the table.</p>
  ${menuSections(categories, 'table')}
</main>
<div class="cartbar" hidden>
  <button type="button" class="cartbar-btn" id="openReview">
    <span class="cartbar-count">0 items</span>
    <span class="cartbar-cta">Review order</span>
    <span class="cartbar-total">0 MAD</span>
  </button>
</div>
<dialog class="sheet" id="review" aria-labelledby="reviewTitle">
  <form method="dialog" class="sheet-inner" id="reviewForm">
    <div class="sheet-top">
      <h2 id="reviewTitle">Your order for table ${h(table.code)}</h2>
      <button class="link" value="close" formnovalidate>Keep browsing</button>
    </div>
    <ul class="review-lines"></ul>
    <label class="field">
      <span>Anything the kitchen should know?</span>
      <textarea name="note" rows="2" maxlength="240" placeholder="Allergies, no onions, bring the tea first..."></textarea>
    </label>
    <div class="review-total"><span>Total</span><strong>0 MAD</strong></div>
    <p class="form-error" role="alert" hidden></p>
    <button type="submit" class="btn btn--primary btn--block" id="sendOrder" value="send">Send order to the kitchen</button>
  </form>
</dialog>
${dishDialog()}
${menuJson(categories)}`,
  });
}

const STEPS = ['new', 'preparing', 'served', 'paid'];

export function guestOrderPage({ table, order, lines }) {
  const idx = STEPS.indexOf(order.status);
  const stepCopy = {
    new: 'Received. Your waiter has it.',
    preparing: 'The kitchen is preparing your order.',
    served: 'Served. Enjoy your meal.',
    paid: 'Paid. Thank you for coming.',
  };
  return page({
    title: `Order ${order.id} | ${RESTAURANT.name}`,
    bodyClass: 'guest',
    scripts: ['/js/guest-status.js'],
    body: `
<header class="plaque-head plaque-head--short">
  <div class="zellige" aria-hidden="true"></div>
  <div class="plaque">
    <p class="plaque-rest">${h(RESTAURANT.name)}</p>
    <h1 class="plaque-code"><span class="plaque-label">Table</span> ${h(table.code)}</h1>
  </div>
</header>
<main class="status" data-poll="/api/t/${h(table.token)}/orders/${order.id}" data-status="${h(order.status)}">
  <h2 class="status-title">Order ${order.id}</h2>
  ${order.status === 'cancelled'
    ? '<p class="status-line">This order was cancelled. Ask your waiter if this is unexpected.</p>'
    : `<ol class="track">${STEPS.map((s, i) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}">${STATUS_LABEL[s]}</li>`).join('')}</ol>
       <p class="status-line">${stepCopy[order.status]}</p>`}
  <p class="status-agent">${order.agent_name ? `Served by ${h(order.agent_name.split(' ')[0])}` : 'A waiter will pick this up shortly'}</p>
  <ul class="review-lines review-lines--static">
    ${lines.map((l) => `<li><span class="q">${l.qty}</span><span class="n">${h(l.name)}</span><span class="p">${mad(l.qty * l.unit_price)}</span></li>`).join('')}
  </ul>
  ${order.note ? `<p class="status-note">Note: ${h(order.note)}</p>` : ''}
  <div class="review-total"><span>Total</span><strong>${mad(order.total)}</strong></div>
  <a class="btn btn--block" href="/t/${h(table.token)}">Order something else</a>
</main>`,
  });
}

export function notFoundPage(msg = 'This page does not exist.') {
  return page({
    title: 'Not found',
    body: `<main class="narrow"><h1 class="h-page">Not found</h1><p>${h(msg)}</p><p><a class="btn" href="/">Go to the start page</a></p></main>`,
  });
}

/* ---------- Staff ---------- */

export function loginPage({ agents, error }) {
  return page({
    title: `Staff sign in | ${RESTAURANT.name}`,
    bodyClass: 'login',
    scripts: ['/js/login.js'],
    body: `
<main class="login-main">
  <h1 class="h-page">Who is working?</h1>
  <form method="post" action="/login" class="login-form">
    <fieldset class="who">
      <legend>Choose your name</legend>
      ${agents.map((a, i) => `
      <label class="who-opt">
        <input type="radio" name="agentId" value="${a.id}" ${i === 0 ? 'required' : ''}>
        <span class="who-name">${h(a.name)}</span>
        <span class="who-role">${a.role === 'manager' ? 'Manager' : 'Waiter'}</span>
      </label>`).join('')}
    </fieldset>
    <label class="field">
      <span>PIN</span>
      <input name="pin" type="password" inputmode="numeric" autocomplete="off" pattern="[0-9]{4}" maxlength="4" required class="pin">
    </label>
    ${error ? `<p class="form-error" role="alert">${h(error)}</p>` : ''}
    <button class="btn btn--primary btn--block">Sign in</button>
  </form>
  <details class="demo-pins">
    <summary>Demo PINs</summary>
    <table>${agents.map((a) => `<tr><td>${h(a.name)}</td><td>${h(a.demo_pin || '')}</td></tr>`).join('')}</table>
  </details>
</main>`,
  });
}

function staffShell({ me, active, title, body, scripts = [], wide = false }) {
  const links = [['board', '/staff', 'Board'], ['orders', '/staff/orders', 'Orders'], ['menu', '/staff/menu', 'Menu'], ['tables', '/staff/tables', 'Tables and QR'], ['team', '/staff/team', 'Team']];
  return page({
    title: `${title} | ${RESTAURANT.name}`,
    bodyClass: 'staff',
    scripts,
    body: `
<header class="topbar">
  <a class="brand" href="/staff">${STAR}<span>${h(RESTAURANT.name)}</span></a>
  <nav class="topnav">${links.map(([k, href, label]) => `<a href="${href}"${k === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
  <form method="post" action="/logout" class="me">
    <span>${h(me.name)}</span>
    <button class="link link--light">Sign out</button>
  </form>
</header>
<main class="staff-main${wide ? ' staff-main--wide' : ''}">${body}</main>`,
  });
}

export function boardPage({ me }) {
  return staffShell({
    me, active: 'board', title: 'Board', wide: true, scripts: ['/js/board.js'],
    body: `
<div class="board-head" data-me="${me.id}" data-role="${h(me.role)}">
  <h1 class="h-page">Live orders</h1>
  <div class="board-tools">
    <div class="seg" role="group" aria-label="Show orders">
      <button type="button" data-scope="all" aria-pressed="${me.role === 'manager'}">Everyone</button>
      <button type="button" data-scope="mine" aria-pressed="${me.role !== 'manager'}">Mine</button>
    </div>
    <label class="check"><input type="checkbox" id="sound"> Sound on new order</label>
  </div>
</div>
<p class="board-onshift" id="onshift"></p>
<div class="board">
  ${['new', 'preparing', 'served'].map((s) => `
  <section class="col col--${s}" data-col="${s}">
    <h2><span>${STATUS_LABEL[s]}</span><span class="col-n">0</span></h2>
    <div class="col-list"></div>
  </section>`).join('')}
</div>
<template id="ticketTpl"><article class="ticket"></article></template>`,
  });
}

export function ordersPage({ me, orders, agents, filters, summary }) {
  const opt = (v, cur, label) => `<option value="${h(v)}"${String(v) === String(cur) ? ' selected' : ''}>${h(label)}</option>`;
  return staffShell({
    me, active: 'orders', title: 'Orders',
    body: `
<h1 class="h-page">Orders</h1>
<form class="filters" method="get">
  <label class="field field--inline"><span>Day</span><input type="date" name="day" value="${h(filters.day)}"></label>
  <label class="field field--inline"><span>Agent</span>
    <select name="agent">${opt('', filters.agent, 'Everyone')}${agents.map((a) => opt(a.id, filters.agent, a.name)).join('')}</select>
  </label>
  <label class="field field--inline"><span>Status</span>
    <select name="status">${opt('', filters.status, 'Any')}${Object.entries(STATUS_LABEL).map(([k, v]) => opt(k, filters.status, v)).join('')}</select>
  </label>
  <button class="btn">Show</button>
</form>

<section class="tally" aria-label="Totals for this day">
  <table class="data">
    <thead><tr><th>Agent</th><th class="num">Orders</th><th class="num">Paid</th><th class="num">Takings</th></tr></thead>
    <tbody>
      ${summary.map((s) => `<tr><td>${h(s.agent_name || 'Unassigned')}</td><td class="num">${s.n}</td><td class="num">${s.paid}</td><td class="num">${mad(s.takings)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No orders on this day.</td></tr>'}
    </tbody>
    ${summary.length ? `<tfoot><tr><td>Total</td><td class="num">${summary.reduce((a, s) => a + s.n, 0)}</td><td class="num">${summary.reduce((a, s) => a + s.paid, 0)}</td><td class="num">${mad(summary.reduce((a, s) => a + s.takings, 0))}</td></tr></tfoot>` : ''}
  </table>
</section>

<table class="data data--orders">
  <thead><tr><th>#</th><th>Time</th><th>Table</th><th>Agent</th><th>Items</th><th>Status</th><th class="num">Total</th><th></th></tr></thead>
  <tbody>
  ${orders.map((o) => `
    <tr>
      <td>${o.id}</td>
      <td>${fmtTime(o.created_at)}</td>
      <td><strong>${h(o.table_code)}</strong> <span class="muted">${h(o.zone)}</span></td>
      <td>${h(o.agent_name || 'Unassigned')}</td>
      <td class="items-cell">${h(o.summary)}</td>
      <td><span class="pill pill--${o.status}">${STATUS_LABEL[o.status]}</span></td>
      <td class="num">${mad(o.total)}</td>
      <td class="row-actions"><a href="/staff/orders/${o.id}/print?copy=bill" target="_blank" rel="noopener">Print bill</a></td>
    </tr>`).join('') || '<tr><td colspan="8" class="empty">Nothing matches these filters. Pick another day or agent.</td></tr>'}
  </tbody>
</table>`,
  });
}

export function menuAdminPage({ me, categories, error }) {
  return staffShell({
    me, active: 'menu', title: 'Menu',
    body: `
<h1 class="h-page">Menu and photos</h1>
<p class="muted">Each dish can have any number of photos. The first one is the cover shown in the menu list. Paste an image link to add one.</p>
${error ? `<p class="form-error" role="alert">${h(error)}</p>` : ''}
${categories.map((c) => `
<h2 class="h-sub">${h(c.name)}</h2>
<ul class="admin-dishes">
  ${c.items.map((it) => `
  <li class="admin-dish" id="item-${it.id}">
    <div class="admin-head">
      <div><strong>${h(it.name)}</strong> <span class="muted">${it.price} MAD</span>${it.available ? '' : ' <span class="pill pill--cancelled">Sold out</span>'}</div>
      <form method="post" action="/staff/menu/items/${it.id}/availability"><button class="link">${it.available ? 'Mark sold out' : 'Back on the menu'}</button></form>
    </div>
    <ul class="admin-photos">
      ${it.images.map((g, i) => `
      <li class="admin-photo">
        <img src="${h(g.url)}" alt="" loading="lazy" onerror="this.classList.add('is-broken')">
        ${i === 0 ? '<span class="cover-tag">Cover</span>' : `<form method="post" action="/staff/menu/images/${g.id}/cover"><button class="link">Make cover</button></form>`}
        <form method="post" action="/staff/menu/images/${g.id}/delete" onsubmit="return confirm('Remove this photo?')"><button class="link link--danger">Remove</button></form>
      </li>`).join('') || '<li class="admin-nophoto">No photos yet</li>'}
    </ul>
    <form class="admin-add" method="post" action="/staff/menu/items/${it.id}/images">
      <label class="field field--grow"><span class="sr-only">Image link for ${h(it.name)}</span>
        <input type="url" name="url" placeholder="https://... image link" required></label>
      <button class="btn">Add photo</button>
    </form>
  </li>`).join('')}
</ul>`).join('')}`,
  });
}

export function tablesPage({ me, tables, baseUrl }) {
  const zones = [...new Set(tables.map((t) => t.zone))];
  return staffShell({
    me, active: 'tables', title: 'Tables and QR',
    body: `
<div class="page-head">
  <h1 class="h-page">Tables and QR codes</h1>
  <a class="btn btn--primary" href="/staff/tables/print" target="_blank" rel="noopener">Print table cards</a>
</div>
<p class="muted">Each code opens the menu for that table at <span class="url">${h(baseUrl)}/t/...</span>. Orders from a table go to the waiter covering its zone at that moment.</p>
${zones.map((z) => `
<h2 class="h-sub">${h(z)}</h2>
<ul class="qr-grid">
  ${tables.filter((t) => t.zone === z).map((t) => `
  <li class="qr-card">
    <div class="qr">${t.svg}</div>
    <div class="qr-meta">
      <strong class="qr-code">${h(t.code)}</strong>
      <span>${h(t.description || '')}</span>
      <span class="muted">${t.seats} seats${t.open ? `, ${t.open} open order${t.open > 1 ? 's' : ''}` : ''}</span>
      <a href="/t/${h(t.token)}" target="_blank" rel="noopener">Open menu</a>
    </div>
  </li>`).join('')}
</ul>`).join('')}`,
  });
}

export function tableCardsPrint({ tables }) {
  return page({
    title: 'Table cards',
    bodyClass: 'print-sheet',
    body: `
<div class="no-print print-bar"><button class="btn btn--primary" onclick="window.print()">Print</button><span>A4, four cards per page. Cut along the dashed lines.</span></div>
<div class="cards">
  ${tables.map((t) => `
  <div class="tent">
    <div class="tent-zellige" aria-hidden="true"></div>
    <p class="tent-rest">${h(RESTAURANT.name)}</p>
    <p class="tent-code">${h(t.code)}</p>
    <div class="tent-qr">${t.svg}</div>
    <p class="tent-hint">Scan to see the menu and order from your table</p>
  </div>`).join('')}
</div>`,
  });
}

export function teamPage({ me, onNow, shifts, stats, nowLabel, isManager }) {
  return staffShell({
    me, active: 'team', title: 'Team',
    body: `
<h1 class="h-page">Team</h1>
<h2 class="h-sub">On shift now <span class="muted">${h(nowLabel)}</span></h2>
<ul class="onnow">
  ${onNow.map((z) => `<li><span class="onnow-zone">${h(z.zone)}</span><strong>${h(z.agent || 'Nobody')}</strong></li>`).join('')}
</ul>

<h2 class="h-sub">Today</h2>
<table class="data">
  <thead><tr><th>Agent</th><th>Role</th><th class="num">Orders</th><th class="num">Open</th><th class="num">Takings</th></tr></thead>
  <tbody>${stats.map((s) => `<tr><td>${h(s.name)}</td><td>${s.role === 'manager' ? 'Manager' : 'Waiter'}</td><td class="num">${s.n}</td><td class="num">${s.open}</td><td class="num">${mad(s.takings)}</td></tr>`).join('')}</tbody>
</table>

<h2 class="h-sub">Shift plan, every day</h2>
<table class="data">
  <thead><tr><th>Agent</th><th>Shift</th><th>Hours</th><th>Zones</th></tr></thead>
  <tbody>${shifts.map((s) => `<tr><td>${h(s.agent_name)}</td><td>${h(s.label)}</td><td>${h(s.start_time)} to ${h(s.end_time === '24:00' ? '00:00' : s.end_time)}</td><td>${h(s.zones.join(', '))}</td></tr>`).join('')}</tbody>
</table>

${isManager ? `
<section class="danger">
  <h2 class="h-sub">Demo data</h2>
  <p class="muted">Deletes every order and restores the sample menu, team, tables and a week of orders.</p>
  <form method="post" action="/staff/demo/reset" onsubmit="return confirm('Reset all demo data?')">
    <button class="btn btn--danger">Reset demo data</button>
  </form>
</section>` : ''}`,
  });
}

export function printPage({ order, lines, copy }) {
  const kitchen = copy === 'kitchen';
  const subtotalHT = Math.round(order.total / 1.1 * 100) / 100;
  const vat = Math.round((order.total - subtotalHT) * 100) / 100;
  return page({
    title: `${kitchen ? 'Kitchen ticket' : 'Bill'} ${order.id}`,
    bodyClass: 'receipt-page',
    body: `
<div class="no-print print-bar">
  <button class="btn btn--primary" onclick="window.print()">Print</button>
  <a class="btn" href="?copy=${kitchen ? 'bill' : 'kitchen'}">${kitchen ? 'Switch to bill' : 'Switch to kitchen ticket'}</a>
</div>
<article class="receipt">
  ${kitchen ? `
  <p class="r-center r-strong">KITCHEN</p>
  <p class="r-table">${h(order.table_code)}</p>
  <p class="r-center">${h(order.zone)}${order.description ? `, ${h(lcFirst(order.description))}` : ''}</p>
  <hr>
  <p>Order ${order.id}  ${fmtTime(order.created_at)}</p>
  <p>Waiter: ${h(order.agent_name || 'Unassigned')}</p>
  <hr>
  <ul class="r-lines r-lines--kitchen">${lines.map((l) => `<li><b>${l.qty} x</b> ${h(l.name)}</li>`).join('')}</ul>
  ${order.note ? `<hr><p class="r-strong">NOTE: ${h(order.note)}</p>` : ''}
  ` : `
  <p class="r-center r-strong r-big">${h(RESTAURANT.name)}</p>
  <p class="r-center">${h(RESTAURANT.address)}</p>
  <p class="r-center">Tel ${h(RESTAURANT.phone)}</p>
  <p class="r-center">ICE ${h(RESTAURANT.ice)}</p>
  <hr>
  <p>Order ${order.id}<span class="r-right">${fmtDateTime(order.created_at)}</span></p>
  <p>Table ${h(order.table_code)}<span class="r-right">${h(order.zone)}</span></p>
  <p>Served by ${h(order.agent_name || 'Unassigned')}</p>
  <hr>
  <ul class="r-lines">${lines.map((l) => `<li><span>${l.qty} x ${h(l.name)}${l.qty > 1 ? `<br><small>@ ${l.unit_price.toFixed(2)}</small>` : ''}</span><span>${(l.qty * l.unit_price).toFixed(2)}</span></li>`).join('')}</ul>
  <hr>
  <p>Total excl. VAT<span class="r-right">${subtotalHT.toFixed(2)}</span></p>
  <p>VAT 10%<span class="r-right">${vat.toFixed(2)}</span></p>
  <p class="r-strong r-big">TOTAL MAD<span class="r-right">${order.total.toFixed(2)}</span></p>
  <hr>
  <p class="r-center">${order.status === 'paid' ? `Paid ${order.paid_at ? fmtTime(order.paid_at) : ''}` : 'Not yet paid'}</p>
  <p class="r-center">Shukran, see you soon</p>
  `}
</article>
<script>if (new URLSearchParams(location.search).has('auto')) addEventListener('load', () => setTimeout(() => print(), 250));</script>`,
  });
}

export { fmtDate, ACTION_LABEL };
