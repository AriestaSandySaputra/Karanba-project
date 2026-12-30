'use strict';

/* Dashboard admin: halaman statis + data dari API JSON (/api/admin/*).
   DOM dibuat dengan fungsi h() memakai textContent, sehingga data dari server tidak pernah
   diperlakukan sebagai HTML (aman dari XSS). */
(() => {
  const $ = (id) => document.getElementById(id);
  const rupiah = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(n || 0);
  const when = (t) => new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  let csrf = '';

  /* ---------- helper DOM ---------- */
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    if (typeof props === 'string') e.className = props;
    else if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k === 'class') e.className = v;
        else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
        else if (k === 'value') e.value = v;
        else if (k === 'checked') e.checked = !!v;
        else if (k === 'disabled') e.disabled = !!v;
        else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
      }
    }
    const add = (k) => {
      if (k == null || k === false) return;
      if (Array.isArray(k)) k.forEach(add);
      else e.append(k instanceof Node ? k : document.createTextNode(String(k)));
    };
    kids.forEach(add);
    return e;
  }

  const C = {
    btn: 'inline-flex items-center justify-center gap-1.5 rounded-full bg-karanba-wine px-4 py-2 text-sm font-bold text-white transition hover:bg-karanba-wineDark disabled:opacity-60',
    soft: 'inline-flex items-center justify-center gap-1.5 rounded-full border border-karanba-sand bg-white px-4 py-2 text-sm font-bold text-karanba-wine transition hover:bg-karanba-cream',
    ghost: 'rounded-full px-3 py-1.5 text-sm font-semibold text-stone-600 transition hover:bg-karanba-cream',
    danger: 'rounded-full px-3 py-1.5 text-sm font-semibold text-red-700 transition hover:bg-red-50',
    input: 'w-full rounded-xl border border-karanba-sand bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-karanba-wine focus:ring-2 focus:ring-karanba-wine/20',
    card: 'rounded-3xl border border-karanba-sand/60 bg-white p-5 shadow-soft'
  };

  function toast(msg, err) {
    const t = h('div', 'pointer-events-auto max-w-sm rounded-2xl px-4 py-3 text-sm font-semibold shadow-soft ' + (err ? 'bg-red-700 text-white' : 'bg-karanba-ink text-white'), msg);
    $('toasts').append(t);
    setTimeout(() => t.remove(), err ? 6000 : 2800);
  }

  /* ---------- API ---------- */
  async function api(method, path, body) {
    const opt = { method, headers: {} };
    if (method !== 'GET') opt.headers['X-CSRF-Token'] = csrf;
    if (body instanceof FormData) opt.body = body;
    else if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    const res = await fetch(path, opt);
    if (res.status === 401) { window.location.assign('/admin/login'); throw new Error('Sesi berakhir.'); }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(j.error || 'Terjadi kesalahan.'); e.fields = j.fields || {}; throw e; }
    return j;
  }
  const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };

  /* ---------- foto: kompres di browser (16:9, lebar maks 800 px, WebP) ---------- */
  // fit: jangan dipotong, pertahankan rasio asli (sisi terpanjang maks 800 px).
  async function compress(file, fit) {
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') throw new Error('Gunakan gambar JPG, PNG, atau WebP.');
    if (file.size > 20 * 1048576) throw new Error('Ukuran file lebih dari 20 MB.');
    const bmp = await createImageBitmap(file);
    const ratio = fit ? bmp.width / bmp.height : 16 / 9;
    let sw = bmp.width, sh = Math.round(sw / ratio);
    if (sh > bmp.height) { sh = bmp.height; sw = Math.round(sh * ratio); }
    const cw = Math.round(Math.min(800, sw, 800 * ratio)), ch = Math.round(cw / ratio);
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    cv.getContext('2d').drawImage(bmp, Math.round((bmp.width - sw) / 2), Math.round((bmp.height - sh) / 2), sw, sh, 0, 0, cw, ch);
    if (bmp.close) bmp.close();
    const toBlob = (t) => new Promise((r) => cv.toBlob(r, t, 0.8));
    let out = await toBlob('image/webp');
    if (!out || out.type !== 'image/webp') out = await toBlob('image/jpeg');
    if (!out) throw new Error('Gagal memproses gambar.');
    return out;
  }

  /* ---------- ikon (SVG garis, gaya Lucide) ---------- */
  const ICONS = {
    dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
    menu: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7',
    pelanggan: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    pesanan: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0',
    settings: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
    bell: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    chevrons: 'M11 17l-5-5 5-5M18 17l-5-5 5-5',
    down: 'm6 9 6 6 6-6',
    external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3',
    eye: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    alert: 'M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
    image: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21',
    box: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
    gift: 'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
    truck: 'M1 3h15v13H1zM16 8h4l3 3v5h-7zM5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    wallet: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
    chef: 'M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 9.18 0A4 4 0 0 1 18 13.87V21H6zM6 17h12',
    check: 'M20 6 9 17l-5-5',
    chat: 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z',
    pin: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
    card: 'M3 5h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM1 10h22'
  };
  function icon(name, cls) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    const attrs = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'shrink-0 ' + (cls || 'h-5 w-5') };
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', ICONS[name]);
    s.append(p);
    return s;
  }

  /* ---------- navigasi ---------- */
  // [kunci, label, ikon, warna chip ikon, kata kunci pencarian]
  const PAGES = [
    ['dashboard', 'Ringkasan', 'dashboard', 'bg-amber-400/20 text-amber-200', 'dashboard beranda statistik home pendapatan omzet'],
    ['pesanan', 'Pesanan', 'pesanan', 'bg-emerald-400/20 text-emerald-200', 'order transaksi penjualan status pembayaran bayar jadwal alamat dikirim'],
    ['snack', 'Snack Box', 'box', 'bg-rose-400/20 text-rose-200', 'snack box custom jenis box kemasan isi box kue minuman buah slot'],
    ['lunch', 'Lunch Box', 'chef', 'bg-orange-400/20 text-orange-200', 'lunch box nasi box makan siang'],
    ['menu', 'Paket & Hampers', 'gift', 'bg-fuchsia-400/20 text-fuchsia-200', 'menu website produk paket hampers foto harga stok katalog'],
    ['pengiriman', 'Kurir & Ongkir', 'truck', 'bg-sky-400/20 text-sky-200', 'kurir ongkir ongkos kirim pengiriman tarif lalamove gojek gosend grab'],
    ['pelanggan', 'Pelanggan', 'pelanggan', 'bg-indigo-400/20 text-indigo-200', 'customer klien logo mitra'],
    ['pengaturan', 'Pengaturan', 'settings', 'bg-violet-400/20 text-violet-200', 'setting whatsapp template wa konfigurasi']
  ];
  const route = () => { const r = location.hash.replace(/^#\/?/, ''); return PAGES.some((p) => p[0] === r) ? r : 'dashboard'; };
  let navQuery = '';

  // Hasil pencarian: label yang diawali kata kunci lebih dulu; hasil pertama = hasil utama (Enter).
  function navMatches() {
    const q = navQuery.trim().toLowerCase();
    if (!q) return PAGES;
    const hit = PAGES.filter((p) => (p[1] + ' ' + p[4]).toLowerCase().includes(q));
    return hit.sort((a, b) => b[1].toLowerCase().startsWith(q) - a[1].toLowerCase().startsWith(q));
  }

  function drawNav() {
    const r = route();
    const list = navMatches();
    $('nav').replaceChildren(...list.map(([k, l, ic, chip], i) => h('a', {
      href: '#/' + k, title: l, 'aria-current': k === r ? 'page' : false, 'data-top': !!navQuery && i === 0,
      class: 'group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/75 transition hover:bg-white/10 hover:text-white aria-[current=page]:bg-karanba-cream aria-[current=page]:text-karanba-wine aria-[current=page]:shadow-lg data-[top]:ring-2 data-[top]:ring-amber-300/70'
    },
    h('span', 'grid h-9 w-9 shrink-0 place-items-center rounded-lg transition group-hover:scale-105 group-aria-[current=page]:bg-karanba-wine group-aria-[current=page]:text-white ' + chip, icon(ic)),
    h('span', 'sb-full flex-1 truncate', l),
    navQuery && i === 0 ? h('kbd', 'sb-full rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 group-aria-[current=page]:bg-karanba-wine/10 group-aria-[current=page]:text-karanba-wine', 'Enter ↵') : null)));
    if (!list.length) $('nav').append(h('p', 'sb-full px-3 py-2 text-sm text-white/60', 'Tidak ditemukan "' + navQuery + '".'));
    $('nav-mobile').replaceChildren(...PAGES.map(([k, l, ic]) => h('a', {
      href: '#/' + k, 'aria-current': k === r ? 'page' : false,
      class: 'flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold text-stone-600 aria-[current=page]:bg-karanba-wine aria-[current=page]:text-white'
    }, icon(ic, 'h-4 w-4'), l)));
    $('title').textContent = PAGES.find((p) => p[0] === r)[1];
    document.title = $('title').textContent + ' · Karanba Admin';
  }

  async function render() {
    drawNav();
    const view = $('view');
    view.replaceChildren(h('p', 'text-stone-500', 'Memuat...'));
    window.reloadMenu = null;
    try {
      const node = await {
        dashboard: pageDashboard, pesanan: pageOrders, snack: pageSnack, lunch: () => pageMenu('lunch'), menu: () => pageMenu('menu'),
        pengiriman: pageShipping, pelanggan: pageCustomers, pengaturan: pageSettings
      }[route()]();
      view.replaceChildren(node);
    } catch (e) {
      view.replaceChildren(h('p', 'rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800', e.message));
    }
  }

  /* ---------- status pesanan (alur sama dengan desain mobile order) ---------- */
  // [label singkat, label timeline, keterangan, warna badge, tombol untuk maju ke status ini]
  const OSTAT = {
    diterima: ['Diterima', 'Pesanan diterima', 'Tersimpan di sistem', 'bg-sky-100 text-sky-800', ''],
    dibayar: ['Dibayar', 'Pembayaran terverifikasi', 'Otomatis dari payment gateway', 'bg-amber-100 text-amber-800', 'Tandai sudah dibayar'],
    disiapkan: ['Disiapkan', 'Sedang disiapkan', 'Dapur memproses pesanan', 'bg-orange-100 text-orange-800', 'Mulai siapkan'],
    dikirim: ['Dikirim', 'Dalam pengiriman', 'Kurir menuju alamat', 'bg-violet-100 text-violet-800', 'Kirim pesanan'],
    selesai: ['Selesai', 'Selesai', 'Pesanan tiba', 'bg-emerald-100 text-emerald-800', 'Tandai selesai'],
    batal: ['Batal', 'Dibatalkan', 'Pesanan dibatalkan', 'bg-stone-200 text-stone-600', '']
  };
  const FLOW = ['diterima', 'dibayar', 'disiapkan', 'dikirim', 'selesai'];
  const canAdvance = (s) => s !== 'batal' && s !== 'selesai';
  const nextStatus = (s) => (canAdvance(s) ? FLOW[FLOW.indexOf(s) + 1] : null);
  const badge = (s) => h('span', 'inline-block shrink-0 rounded-full px-2.5 py-0.5 font-sans text-[11px] font-bold ' + (OSTAT[s] || OSTAT.diterima)[3], (OSTAT[s] || [s])[0]);
  const orderNo = (o) => '#' + String(o.id).padStart(4, '0');
  const fullDate = (t) => new Date(t).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const waLink = (phone) => { const d = String(phone || '').replace(/\D/g, ''); return d ? 'https://wa.me/' + (d.startsWith('0') ? '62' + d.slice(1) : d) : ''; };
  const orderFilter = { status: '', q: '' };

  async function setOrderStatus(o, s) {
    if (s === 'batal' && !window.confirm('Batalkan pesanan ' + orderNo(o) + ' dari ' + o.name + '?')) return false;
    await api('PATCH', '/api/admin/orders/' + o.id + '/status', { status: s });
    o.status = s;
    toast('Pesanan ' + orderNo(o) + ': ' + OSTAT[s][0] + '.');
    return true;
  }

  // Baris pesanan ringkas (dipakai Ringkasan dan halaman Pesanan).
  function orderRow(o, reload) {
    const next = nextStatus(o.status);
    return h('li', 'flex flex-wrap items-center gap-x-4 gap-y-2 py-3',
      h('button', { class: 'min-w-0 flex-1 basis-full text-left sm:basis-0', on: { click: () => openOrder(o, reload) } },
        h('span', 'flex items-center gap-2', h('span', 'text-xs font-bold text-stone-500', orderNo(o)), h('span', 'truncate text-sm font-bold hover:text-karanba-wine', o.name), badge(o.status)),
        h('span', 'mt-0.5 block truncate text-xs text-stone-500',
          (o.eventAt ? 'Tiba ' + fullDate(o.eventAt) + ' · ' : 'Dibuat ' + when(o.createdAt) + ' · ') + o.items.map((l) => l.name + ' ×' + l.qty).join(', '))),
      h('span', 'mr-auto whitespace-nowrap text-sm font-bold text-karanba-wine sm:mr-0', rupiah(o.total)),
      next ? h('button', { class: C.soft + ' !px-3 !py-1.5 !text-xs', on: { click: guard(async () => { if (await setOrderStatus(o, next)) reload(); }) } }, OSTAT[next][4]) : null);
  }

  /* ---------- laci detail pesanan ---------- */
  function openOrder(o, reload) {
    const done = (s) => { reload(); if (s) openOrder(o, reload); };
    const step = FLOW.indexOf(o.status);
    const timeline = h('ol', 'space-y-0', FLOW.map((s, i) => {
      const state = o.status === 'batal' ? 'todo' : i < step ? 'done' : i === step ? 'now' : 'todo';
      return h('li', 'relative flex gap-3 pb-4 last:pb-0',
        i < FLOW.length - 1 ? h('span', 'absolute left-[13px] top-7 h-[calc(100%-1.5rem)] w-0.5 ' + (i < step && o.status !== 'batal' ? 'bg-karanba-wine' : 'bg-karanba-sand')) : null,
        h('span', 'relative grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ' +
          (state === 'done' ? 'bg-karanba-wine text-white' : state === 'now' ? 'bg-karanba-wine text-white ring-4 ring-karanba-wine/20' : 'border-2 border-karanba-sand bg-white text-stone-400'),
          state === 'done' ? icon('check', 'h-3.5 w-3.5') : String(i + 1)),
        h('span', 'pt-0.5 text-sm', h('span', 'block font-bold ' + (state === 'todo' ? 'text-stone-400' : ''), OSTAT[s][1]), h('span', 'block text-xs text-stone-500', OSTAT[s][2])));
    }));
    const row = (ic, label, ...val) => h('div', 'flex gap-3 py-2.5',
      h('span', 'grid h-8 w-8 shrink-0 place-items-center rounded-full bg-karanba-cream text-karanba-wine', icon(ic, 'h-4 w-4')),
      h('div', 'min-w-0 text-sm', h('p', 'text-xs font-bold uppercase tracking-wide text-stone-500', label), ...val));
    const muted = (t) => h('p', 'text-stone-400', t);
    const subtotal = o.total - (o.shippingFee || 0);
    const wa = waLink(o.phone);

    const sel = h('select', { 'aria-label': 'Ubah status', class: C.input + ' !w-auto !py-2' }, Object.entries(OSTAT).map(([k, v]) => h('option', { value: k }, v[0])));
    sel.value = o.status;
    sel.addEventListener('change', guard(async () => { if (await setOrderStatus(o, sel.value)) done(true); else sel.value = o.status; }));
    const next = nextStatus(o.status);

    $('drawer').replaceChildren(h('div', 'flex h-full flex-col',
      h('div', 'flex items-center justify-between gap-3 border-b border-karanba-sand/60 bg-white px-5 py-4',
        h('div', 'min-w-0', h('p', 'text-xs font-bold text-stone-500', 'No. pesanan ' + orderNo(o) + ' · dibuat ' + when(o.createdAt)),
          h('h2', 'display-font flex items-center gap-2 truncate text-xl font-bold text-karanba-wine', o.name, badge(o.status))),
        h('button', { class: C.ghost, 'aria-label': 'Tutup', on: { click: () => $('drawer').close() } }, 'Tutup')),
      h('div', 'flex-1 space-y-4 overflow-y-auto p-5',
        h('section', C.card, h('h3', 'mb-3 font-bold text-karanba-wine', 'Status pesanan'), timeline,
          o.status === 'batal' ? h('p', 'mt-3 rounded-xl bg-stone-100 px-3 py-2 text-sm font-semibold text-stone-600', 'Pesanan ini dibatalkan.') : null),
        h('section', C.card + ' divide-y divide-karanba-sand/50 !py-2',
          row('pelanggan', 'Pemesan', h('p', 'font-semibold', o.name), o.phone ? h('p', 'text-stone-600', o.phone) : muted('No. WhatsApp belum ada')),
          row('clock', 'Jadwal tiba', o.eventAt ? h('p', 'font-semibold', fullDate(o.eventAt)) : muted('Belum diisi')),
          row('pin', 'Alamat', o.address ? h('p', 'whitespace-pre-line', o.address) : muted('Belum diisi'), o.addressNote ? h('p', 'mt-1 text-xs text-stone-500', 'Patokan: ' + o.addressNote) : null),
          row('truck', 'Pengiriman', o.courier ? h('p', '', h('span', 'font-semibold', o.courier), o.distanceKm ? ' · ' + o.distanceKm.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' km' : '') : muted('Kurir belum dipilih')),
          row('card', 'Pembayaran', o.paymentMethod ? h('p', 'font-semibold', o.paymentMethod) : muted('Metode belum tercatat'))),
        h('section', C.card, h('h3', 'mb-2 font-bold text-karanba-wine', 'Pesanan'),
          h('ul', 'divide-y divide-karanba-sand/50', o.items.map((l) => h('li', 'flex justify-between gap-3 py-2.5 text-sm',
            h('div', 'min-w-0', h('p', 'font-semibold', l.name, h('span', 'font-normal text-stone-500', ' × ' + l.qty)),
              l.detail ? h('p', 'text-xs text-stone-500', l.detail) : null, h('p', 'text-xs text-stone-400', rupiah(l.price) + ' / box')),
            h('span', 'whitespace-nowrap font-semibold', rupiah(l.price * l.qty))))),
          h('dl', 'mt-2 space-y-1 border-t border-karanba-sand/60 pt-3 text-sm',
            h('div', 'flex justify-between', h('dt', 'text-stone-600', 'Subtotal'), h('dd', '', rupiah(subtotal))),
            h('div', 'flex justify-between', h('dt', 'text-stone-600', 'Ongkir' + (o.courier ? ' ' + o.courier : '')), h('dd', '', o.shippingFee ? rupiah(o.shippingFee) : '–')),
            h('div', 'flex justify-between pt-1 text-base font-bold text-karanba-wine', h('dt', '', 'Total bayar'), h('dd', '', rupiah(o.total)))),
          o.note ? h('p', 'mt-3 rounded-xl bg-karanba-cream/60 px-3 py-2 text-sm', h('span', 'font-bold', 'Catatan: '), o.note) : null)),
      h('div', 'flex flex-wrap items-center gap-2 border-t border-karanba-sand/60 bg-white px-5 py-3',
        wa ? h('a', { href: wa, target: '_blank', rel: 'noopener noreferrer', class: C.soft }, icon('chat', 'h-4 w-4'), 'Chat pelanggan') : null,
        h('label', 'ml-auto flex items-center gap-2 text-sm font-semibold text-stone-600', 'Status', sel),
        next ? h('button', { class: C.btn, on: { click: guard(async () => { if (await setOrderStatus(o, next)) done(true); }) } }, OSTAT[next][4]) : null)));
    if (!$('drawer').open) $('drawer').showModal();
  }

  /* ---------- Ringkasan ---------- */
  async function pageDashboard() {
    const d = await api('GET', '/api/admin/dashboard');
    const os = d.orderStats;
    const kpi = (label, value, tone, ic, chip, sub) => h('div', C.card + ' flex items-start justify-between gap-3',
      h('div', 'min-w-0', h('p', 'break-words text-xl font-bold sm:text-3xl ' + tone, String(value)), h('p', 'text-sm font-semibold text-stone-600', label),
        sub ? h('p', 'mt-0.5 text-xs text-stone-400', sub) : null),
      h('span', 'hidden h-11 w-11 shrink-0 place-items-center rounded-2xl sm:grid ' + chip, icon(ic)));
    const goOrders = (s) => () => { orderFilter.status = s; orderFilter.q = ''; location.hash = '#/pesanan'; };
    const reload = () => render();
    return h('div', '',
      h('section', 'grid grid-cols-2 gap-4 lg:grid-cols-4',
        kpi('Pesanan baru', os.diterima, 'text-sky-700', 'pesanan', 'bg-sky-50 text-sky-600', 'Menunggu pembayaran'),
        kpi('Perlu disiapkan', os.dibayar + os.disiapkan, 'text-amber-700', 'chef', 'bg-amber-50 text-amber-600', 'Sudah dibayar'),
        kpi('Dalam pengiriman', os.dikirim, 'text-violet-700', 'truck', 'bg-violet-50 text-violet-600', 'Kurir menuju alamat'),
        kpi('Pendapatan bulan ini', rupiah(d.revenueMonth), 'text-emerald-700', 'wallet', 'bg-emerald-50 text-emerald-600', 'Pesanan yang sudah dibayar')),
      h('section', C.card + ' mt-6',
        h('div', 'mb-4 flex items-center justify-between gap-3', h('h2', 'font-bold text-karanba-wine', 'Alur pesanan'),
          h('button', { class: C.ghost + ' !text-xs', on: { click: goOrders('batal') } }, os.batal + ' dibatalkan')),
        h('ol', 'grid grid-cols-2 gap-2 sm:grid-cols-5', FLOW.map((s, i) => h('li', '', h('button', {
          class: 'flex w-full flex-col items-start rounded-2xl border border-karanba-sand/60 p-3 text-left transition hover:border-karanba-wine hover:bg-karanba-cream/40', on: { click: goOrders(s) }
        },
          h('span', 'flex w-full items-center justify-between', h('span', 'text-xs font-bold text-stone-400', 'Tahap ' + (i + 1)), badge(s)),
          h('span', 'mt-1 text-2xl font-bold', String(os[s])), h('span', 'text-xs font-semibold text-stone-600', OSTAT[s][1])))))),
      h('div', 'mt-6 grid gap-6 lg:grid-cols-5',
        h('section', C.card + ' lg:col-span-3',
          h('div', 'flex items-center justify-between gap-3', h('h2', 'font-bold text-karanba-wine', 'Pesanan terbaru'), h('a', { href: '#/pesanan', class: C.ghost + ' !text-xs' }, 'Lihat semua')),
          d.orders.length ? h('ul', 'divide-y divide-karanba-sand/50', d.orders.map((o) => orderRow(o, reload))) : h('p', 'mt-3 text-sm text-stone-500', 'Belum ada pesanan.')),
        h('section', C.card + ' lg:col-span-2',
          h('h2', 'font-bold text-karanba-wine', 'Perlu perhatian'),
          h('p', 'mt-0.5 text-xs text-stone-500', d.stats.aktif + ' menu tampil · ' + d.stats.habis + ' habis'),
          d.attention.length
            ? h('ul', 'mt-3 divide-y divide-karanba-sand/50', d.attention.map((a) => h('li', 'flex items-center justify-between gap-3 py-2.5 text-sm',
              h('button', { class: 'truncate font-semibold hover:text-karanba-wine', on: { click: guard(() => openDrawer(a.id)) } }, a.name),
              h('span', 'shrink-0 text-xs font-bold text-amber-800', a.why))))
            : h('p', 'mt-3 text-sm font-semibold text-emerald-700', 'Semua menu sudah lengkap.'))));
  }

  /* ---------- Menu (dipakai halaman Snack Box → isi box, Lunch Box, Paket & Hampers) ---------- */
  const STATUS = { aktif: 'Tampil', habis: 'Habis', sembunyi: 'Disembunyikan' };
  const isPiece = (slug) => /^isi-/.test(slug || ''); // isi Snack Box custom per item (lemper, air mineral, ...)
  const SCOPES = {
    snack: { has: isPiece, noun: 'isi box', unit: '/pcs' },
    lunch: { has: (s) => s === 'lunch-box', noun: 'Lunch Box', unit: '/box' },
    menu: { has: (s) => !isPiece(s) && s !== 'lunch-box', noun: 'menu', unit: '/box' }
  };
  const scopeOf = (slug) => Object.keys(SCOPES).find((k) => SCOPES[k].has(slug)) || 'menu';
  const shortCat = (t) => t.replace(/^Isi Box · /, '');
  const filtersBy = {};

  function itemCard(it, reload) {
    const setStatus = (s) => guard(async () => { await api('PATCH', '/api/admin/menu/' + it.id + '/status', { status: s }); reload(); });
    const price = it.price > 0 ? [h('span', 'font-bold text-karanba-wine', rupiah(it.price)), ' ' + it.unit] : h('span', 'font-semibold text-amber-800', 'Harga belum diisi');
    const actions = h('div', 'mt-3 flex flex-wrap items-center gap-1 border-t border-karanba-sand/50 pt-3',
      h('button', { class: C.soft + ' !px-3 !py-1.5', on: { click: guard(() => openDrawer(it.id)) } }, 'Edit'),
      h('button', { class: C.ghost, on: { click: setStatus(it.status === 'habis' ? 'aktif' : 'habis') } }, it.status === 'habis' ? 'Tersedia' : 'Tandai habis'),
      h('button', { class: C.ghost, on: { click: setStatus(it.status === 'sembunyi' ? 'aktif' : 'sembunyi') } }, it.status === 'sembunyi' ? 'Tampilkan' : 'Sembunyikan'),
      h('button', {
        class: C.danger + ' ml-auto', on: {
          click: guard(async () => {
            if (!window.confirm('Hapus menu "' + it.name + '"?')) return;
            await api('DELETE', '/api/admin/menu/' + it.id); toast('Menu dihapus.'); reload();
          })
        }
      }, 'Hapus'));
    const dim = it.status === 'sembunyi' ? ' opacity-70' : '';
    if (isPiece(it.categorySlug)) { // isi box: kartu ringkas dengan foto kecil, seperti daftar pilihan di desain
      return h('li', 'flex flex-col rounded-3xl border border-karanba-sand/60 bg-white p-4 shadow-soft' + dim,
        h('div', 'flex items-start justify-between gap-2',
          h('div', 'flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-karanba-sand',
            it.photoPath
              ? h('img', { src: '/Foto/' + it.photoPath, alt: '', width: 48, height: 48, loading: 'lazy', class: 'h-full w-full object-cover' + (it.status === 'habis' ? ' grayscale' : '') })
              : icon('image', 'h-5 w-5 text-karanba-wine/50')),
          h('div', 'min-w-0 flex-1', h('p', 'text-[11px] font-bold uppercase tracking-wide text-karanba-taupe', shortCat(it.categoryTitle)), h('h3', 'truncate font-bold', it.name)),
          h('span', 'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ' + (it.status === 'aktif' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'), STATUS[it.status])),
        h('p', 'mt-1 min-h-[2.5rem] text-xs leading-5 text-stone-500', it.note || '–'),
        h('p', 'mt-1 text-sm', price), actions);
    }
    const photo = it.photoPath
      ? h('img', { src: '/Foto/' + it.photoPath, alt: '', width: 640, height: 360, loading: 'lazy', class: 'h-full w-full object-cover' + (it.status === 'habis' ? ' grayscale' : '') })
      : h('span', 'flex h-full items-center justify-center text-sm font-semibold text-karanba-wine/70', 'Belum ada foto');
    return h('li', 'overflow-hidden rounded-3xl border border-karanba-sand/60 bg-white shadow-soft' + dim,
      h('div', 'relative aspect-[16/9] bg-karanba-sand', photo,
        h('span', 'absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-karanba-wine', STATUS[it.status])),
      h('div', 'p-4',
        h('p', 'text-[11px] font-bold uppercase tracking-wide text-karanba-taupe', it.categoryTitle),
        h('h3', 'truncate text-lg font-bold', it.name),
        h('p', 'mt-1 text-sm text-stone-600', price, ' · ' + (it.contents || []).length + ' isi'),
        actions));
  }

  async function pageMenu(scope) {
    const sc = SCOPES[scope];
    const filters = filtersBy[scope] || (filtersBy[scope] = { q: '', cat: '0', status: '' });
    const grid = h('div', '');
    const chips = h('div', 'flex flex-wrap gap-2');
    let cats = [];
    const drawChips = () => chips.replaceChildren(...(cats.length > 1 ? [['0', 'Semua'], ...cats.map((c) => [String(c.id), shortCat(c.title)])] : []).map(([id, label]) =>
      h('button', {
        'aria-pressed': String(filters.cat === id), class: 'rounded-full border px-4 py-1.5 text-sm font-bold transition aria-[pressed=true]:border-karanba-wine aria-[pressed=true]:bg-karanba-wine aria-[pressed=true]:text-white border-karanba-sand bg-white text-stone-700 hover:bg-karanba-cream',
        on: { click: () => { filters.cat = id; drawChips(); load(); } }
      }, label)));
    const load = guard(async () => {
      const qs = new URLSearchParams({ q: filters.q, cat: filters.cat, status: filters.status });
      const d = await api('GET', '/api/admin/menu?' + qs);
      cats = d.categories.filter((c) => sc.has(c.slug));
      const items = d.items.filter((it) => sc.has(it.categorySlug));
      grid.replaceChildren(items.length
        ? h('ul', 'grid gap-5 sm:grid-cols-2 ' + 'xl:grid-cols-3', items.map((it) => itemCard(it, load)))
        : h('p', C.card + ' py-10 text-center text-sm text-stone-600', 'Tidak ada ' + sc.noun + ' yang cocok.'));
    });
    window.reloadMenu = load; // dipanggil setelah laci edit disimpan
    let timer;
    const search = h('input', { type: 'search', value: filters.q, placeholder: 'Cari nama ' + sc.noun + '...', 'aria-label': 'Cari ' + sc.noun, class: C.input + ' w-full sm:w-auto sm:min-w-0 sm:flex-1' });
    search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { filters.q = search.value; load(); }, 250); });
    const stSel = h('select', { 'aria-label': 'Status', class: C.input + ' !w-auto' },
      h('option', { value: '' }, 'Semua status'), Object.entries(STATUS).map(([k, v]) => h('option', { value: k }, v)));
    stSel.value = filters.status;
    stSel.addEventListener('change', () => { filters.status = stSel.value; load(); });
    await load();
    drawChips();
    return h('div', 'space-y-4',
      h('div', 'flex flex-wrap items-center gap-2', search, stSel,
        h('button', { class: C.btn + ' ml-auto', on: { click: guard(() => openDrawer(0, scope)) } }, '+ Tambah ' + sc.noun)),
      chips, grid);
  }

  /* ---------- laci tambah/edit menu ---------- */
  async function openDrawer(id, scope) {
    const list = await api('GET', '/api/admin/menu');
    const found = id ? await api('GET', '/api/admin/menu/' + id) : null;
    const sc = SCOPES[found ? scopeOf(found.categorySlug) : scope || 'menu'];
    const cats = list.categories.filter((c) => sc.has(c.slug));
    const it = found || { categoryId: cats[0] ? cats[0].id : 0, name: '', contents: [], note: '', price: 0, unit: sc.unit, priceFrom: false, status: 'aktif', photoPath: '' };
    const piece = sc === SCOPES.snack;
    let photoBlob = null;
    const errs = {};
    const f = (name, label, input) => h('label', 'block', h('span', 'mb-1 block text-sm font-bold', label), input, (errs[name] = h('span', 'mt-1 block text-xs font-semibold text-red-700')));

    const preview = h('img', { src: it.photoPath ? '/Foto/' + it.photoPath : 'data:,', alt: 'Foto menu', class: 'h-full w-full object-cover' + (it.photoPath ? '' : ' hidden') });
    const info = h('p', 'mt-2 text-xs text-stone-500', 'Foto dipotong 16:9 dan dikecilkan otomatis di browser sebelum diunggah.');
    const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', class: 'mt-3 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-karanba-wine file:px-4 file:py-2 file:text-sm file:font-bold file:text-white hover:file:bg-karanba-wineDark' });
    file.addEventListener('change', async () => {
      const src = file.files[0];
      if (!src) return;
      try {
        photoBlob = await compress(src);
        preview.src = URL.createObjectURL(photoBlob);
        preview.classList.remove('hidden');
        info.textContent = 'Siap diunggah: ' + Math.max(1, Math.round(photoBlob.size / 1024)) + ' KB (asli ' + Math.max(1, Math.round(src.size / 1024)) + ' KB).';
      } catch (e) { photoBlob = null; file.value = ''; info.textContent = e.message; }
    });

    const name = h('input', { value: it.name, maxlength: 60, class: C.input });
    const cat = h('select', { class: C.input }, cats.map((c) => h('option', { value: String(c.id) }, c.title)));
    cat.value = String(it.categoryId);
    const price = h('input', { type: 'number', min: 0, step: 500, inputmode: 'numeric', value: it.price || '', class: C.input });
    const unit = h('input', { value: it.unit, maxlength: 20, class: C.input });
    const from = h('input', { type: 'checkbox', checked: it.priceFrom, class: 'h-4 w-4 accent-karanba-wine' });
    const contents = h('textarea', { rows: 5, class: C.input }); contents.value = (it.contents || []).join('\n');
    const note = h('input', { value: it.note, maxlength: 120, class: C.input });
    const status = h('div', 'grid grid-cols-3 gap-1 rounded-full bg-karanba-sand/50 p-1', Object.entries(STATUS).map(([k, v]) =>
      h('label', 'cursor-pointer', h('input', { type: 'radio', name: 'status', value: k, checked: it.status === k, class: 'peer sr-only' }),
        h('span', 'block rounded-full px-2 py-2 text-center text-xs font-bold text-stone-600 transition peer-checked:bg-karanba-wine peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-karanba-wine', k === 'sembunyi' ? 'Sembunyi' : v))));

    const save = h('button', { class: C.btn }, 'Simpan');
    save.addEventListener('click', async () => {
      Object.values(errs).forEach((e) => { e.textContent = ''; });
      const fd = new FormData();
      fd.set('name', name.value); fd.set('category', cat.value); fd.set('price', price.value || '0'); fd.set('unit', unit.value);
      fd.set('price_from', from.checked ? 'on' : ''); fd.set('contents', contents.value); fd.set('note', note.value);
      fd.set('status', status.querySelector('input:checked').value);
      if (photoBlob) fd.set('photo', photoBlob, 'foto.' + (photoBlob.type === 'image/webp' ? 'webp' : 'jpg'));
      save.disabled = true;
      try {
        await api('POST', id ? '/api/admin/menu/' + id : '/api/admin/menu', fd);
        $('drawer').close();
        toast('Menu disimpan.');
        if (window.reloadMenu) window.reloadMenu(); else render();
      } catch (e) {
        Object.entries(e.fields || {}).forEach(([k, v]) => { if (errs[k]) errs[k].textContent = v; });
        toast(e.message, true);
      }
      save.disabled = false;
    });

    $('drawer').replaceChildren(h('div', 'flex h-full flex-col',
      h('div', 'flex items-center justify-between border-b border-karanba-sand/60 bg-white px-5 py-4',
        h('h2', 'display-font text-xl font-bold text-karanba-wine', (id ? 'Edit ' : 'Tambah ') + sc.noun),
        h('button', { class: C.ghost, 'aria-label': 'Tutup', on: { click: () => $('drawer').close() } }, 'Tutup')),
      h('div', 'flex-1 space-y-4 overflow-y-auto p-5',
        h('div', 'rounded-3xl border border-karanba-sand/60 bg-white p-4 shadow-soft', h('p', 'mb-2 text-sm font-bold', piece ? 'Foto item' : 'Foto menu'),
          h('div', 'aspect-[16/9] overflow-hidden rounded-xl bg-karanba-sand', preview), file, info, (errs.photo = h('p', 'mt-1 text-xs font-semibold text-red-700'))),
        f('name', 'Nama ' + sc.noun, name), f('category', 'Kategori', cat),
        h('div', 'grid grid-cols-2 gap-3', f('price', piece ? 'Harga per item (Rp)' : 'Harga (Rp)', price), f('unit', 'Satuan', unit)),
        piece ? null : h('label', 'flex items-center gap-2 text-sm font-semibold', from, 'Tampilkan "Mulai dari"'),
        piece ? null : f('contents', 'Isi menu (satu per baris)', contents),
        f('note', piece ? 'Deskripsi singkat (opsional)' : 'Catatan (opsional)', note),
        h('fieldset', '', h('legend', 'mb-1 text-sm font-bold', 'Status'), status)),
      h('div', 'flex justify-end gap-2 border-t border-karanba-sand/60 bg-white px-5 py-3',
        h('button', { class: C.soft, on: { click: () => $('drawer').close() } }, 'Batal'), save)));
    $('drawer').showModal();
    name.focus();
  }

  /* ---------- Pelanggan ---------- */
  async function pageCustomers() {
    const list = await api('GET', '/api/admin/customers');
    const reload = () => render();
    const add = () => {
      let blob = null;
      const name = h('input', { maxlength: 60, class: C.input });
      const row = h('select', { class: C.input }, h('option', { value: '1' }, 'Baris 1 (ke kiri)'), h('option', { value: '2' }, 'Baris 2 (ke kanan)'));
      const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', class: 'block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-karanba-wine file:px-4 file:py-2 file:text-sm file:font-bold file:text-white' });
      const err = h('p', 'text-xs font-semibold text-red-700');
      file.addEventListener('change', () => { blob = file.files[0] || null; });
      const save = h('button', { class: C.btn }, 'Simpan');
      save.addEventListener('click', async () => {
        err.textContent = '';
        const fd = new FormData();
        fd.set('name', name.value); fd.set('row', row.value);
        if (blob) fd.set('logo', blob, blob.name);
        save.disabled = true;
        try { await api('POST', '/api/admin/customers', fd); $('modal').close(); toast('Pelanggan ditambahkan.'); reload(); }
        catch (e) { err.textContent = Object.values(e.fields || {}).join(' ') || e.message; }
        save.disabled = false;
      });
      $('modal').replaceChildren(h('div', 'space-y-4 p-6', h('h2', 'display-font text-xl font-bold text-karanba-wine', 'Tambah pelanggan'),
        h('label', 'block', h('span', 'mb-1 block text-sm font-bold', 'Nama pelanggan'), name),
        h('label', 'block', h('span', 'mb-1 block text-sm font-bold', 'Baris'), row),
        h('label', 'block', h('span', 'mb-1 block text-sm font-bold', 'Logo (PNG/JPG/WebP)'), file), err,
        h('div', 'flex justify-end gap-2', h('button', { class: C.soft, on: { click: () => $('modal').close() } }, 'Batal'), save)));
      $('modal').showModal();
    };
    return h('div', '',
      h('div', 'mb-5 flex justify-end', h('button', { class: C.btn, on: { click: add } }, '+ Tambah pelanggan')),
      list.length ? h('ul', 'grid gap-3 sm:grid-cols-2', list.map((c) => h('li', 'flex items-center gap-3 rounded-2xl border border-karanba-sand/60 bg-white p-3 shadow-soft',
        h('div', 'flex h-14 w-24 shrink-0 items-center justify-center rounded-xl bg-karanba-cream p-1.5', c.photoPath ? h('img', { src: '/Foto/' + c.photoPath, alt: '', loading: 'lazy', class: 'max-h-full max-w-full object-contain' }) : null),
        h('p', 'min-w-0 flex-1 truncate text-sm font-bold', c.name), h('span', 'text-xs font-semibold text-stone-500', 'Baris ' + c.row),
        h('button', {
          class: C.danger, on: {
            click: guard(async () => {
              if (!window.confirm('Hapus pelanggan "' + c.name + '"?')) return;
              await api('DELETE', '/api/admin/customers/' + c.id); toast('Pelanggan dihapus.'); reload();
            })
          }
        }, 'Hapus'))))
        : h('p', C.card + ' text-sm text-stone-600', 'Belum ada pelanggan.'));
  }

  /* ---------- Pesanan ---------- */
  async function pageOrders() {
    const box = h('section', C.card + ' !py-2');
    const tabs = h('div', 'flex gap-2 overflow-x-auto pb-1');
    let orders = [];
    const draw = () => {
      const q = orderFilter.q.trim().toLowerCase();
      const count = (s) => orders.filter((o) => !s || o.status === s).length;
      tabs.replaceChildren(...[['', 'Semua'], ...Object.entries(OSTAT).map(([k, v]) => [k, v[0]])].map(([k, label]) => h('button', {
        'aria-pressed': String(orderFilter.status === k),
        class: 'flex shrink-0 items-center gap-1.5 rounded-full border border-karanba-sand bg-white px-4 py-1.5 text-sm font-bold text-stone-700 transition hover:bg-karanba-cream aria-[pressed=true]:border-karanba-wine aria-[pressed=true]:bg-karanba-wine aria-[pressed=true]:text-white',
        on: { click: () => { orderFilter.status = k; draw(); } }
      }, label, h('span', 'rounded-full bg-black/10 px-1.5 text-[11px]', String(count(k))))));
      const list = orders.filter((o) => (!orderFilter.status || o.status === orderFilter.status) &&
        (!q || [orderNo(o), o.name, o.phone, o.address].join(' ').toLowerCase().includes(q)));
      box.replaceChildren(list.length
        ? h('ul', 'divide-y divide-karanba-sand/50', list.map((o) => orderRow(o, load)))
        : h('p', 'py-10 text-center text-sm text-stone-600', orders.length ? 'Tidak ada pesanan yang cocok.' : 'Belum ada pesanan.'));
    };
    const load = guard(async () => { orders = await api('GET', '/api/admin/orders'); draw(); });
    const search = h('input', { type: 'search', value: orderFilter.q, placeholder: 'Cari nama, no. WhatsApp, no. pesanan, alamat...', 'aria-label': 'Cari pesanan', class: C.input });
    search.addEventListener('input', () => { orderFilter.q = search.value; draw(); });
    await load();
    return h('div', 'space-y-4', search, tabs, box,
      h('p', 'text-xs text-stone-500', 'Menampilkan 100 pesanan terakhir. Status "Dibayar" nantinya diisi otomatis oleh payment gateway; sementara ini bisa ditandai manual.'));
  }

  /* ---------- editor daftar (jenis box, kurir): disimpan utuh lewat PUT ---------- */
  // fixed: jumlah baris tetap; tanpa "+ Tambah baris", dan "Kosongkan" mengisi ulang baris dengan blank alih-alih menghapusnya.
  async function listEditor({ path, title, desc, cols, blank, fixed }) {
    let rows = await api('GET', path);
    const pad = () => { while (fixed && rows.length < fixed) rows.push({ ...blank }); };
    pad();
    const body = h('tbody', 'divide-y divide-karanba-sand/50');
    const err = h('p', 'text-sm font-semibold text-red-700');
    const draw = () => body.replaceChildren(...rows.map((r, i) => {
      const calcs = [];
      const tr = h('tr', 'align-middle', cols.map((c) => {
        if (c.calc) { const td = h('td', 'whitespace-nowrap px-2 py-2 text-sm font-semibold text-stone-600', c.calc(r)); calcs.push([td, c]); return td; }
        if (c.type === 'photo') return h('td', 'px-2 py-2', photoCell(r, c, draw));
        const inp = c.type === 'checkbox'
          ? h('input', { type: 'checkbox', checked: r[c.k], 'aria-label': c.label, class: 'h-4 w-4 accent-karanba-wine' })
          : h('input', { type: c.type || 'text', value: c.type === 'number' && !r[c.k] ? '' : r[c.k] ?? '', min: c.min, max: c.max, step: c.step, maxlength: c.max ? false : 60, inputmode: c.type === 'number' ? 'numeric' : false, 'aria-label': c.label, class: C.input + ' !py-2 ' + (c.w || '') });
        inp.addEventListener('input', () => {
          r[c.k] = c.type === 'checkbox' ? inp.checked : c.type === 'number' ? Number(inp.value) || 0 : inp.value;
          calcs.forEach(([td, cc]) => { td.textContent = cc.calc(r); });
        });
        return h('td', 'px-2 py-2' + (c.type === 'checkbox' ? ' text-center' : ''), inp);
      }), h('td', 'px-2 py-2 text-right', fixed
        ? h('button', { class: C.danger, 'aria-label': 'Hapus isi baris ' + (i + 1), on: { click: () => { Object.assign(r, blank); draw(); } } }, 'Hapus')
        : h('button', { class: C.danger, 'aria-label': 'Hapus baris ' + (i + 1), on: { click: () => { rows.splice(i, 1); draw(); } } }, 'Hapus')));
      return tr;
    }));
    draw();
    const save = h('button', { class: C.btn }, 'Simpan');
    save.addEventListener('click', async () => {
      err.textContent = '';
      save.disabled = true;
      try { rows = await api('PUT', path, rows); pad(); draw(); toast(title + ' disimpan.'); } catch (e) { err.textContent = Object.values(e.fields || {}).join(' ') || e.message; }
      save.disabled = false;
    });
    return h('section', C.card + ' space-y-3',
      h('div', '', h('h2', 'font-bold text-karanba-wine', title), h('p', 'mt-0.5 text-xs leading-5 text-stone-500', desc)),
      h('div', 'overflow-x-auto', h('table', 'w-full min-w-[640px] text-left text-sm',
        h('thead', 'text-xs uppercase tracking-wide text-stone-500', h('tr', '', cols.map((c) => h('th', 'px-2 py-2 font-bold', c.label)), h('th', ''))), body)),
      err,
      h('div', 'flex flex-wrap justify-between gap-2',
        fixed ? h('span', '') : h('button', { class: C.soft, on: { click: () => { rows.push({ ...blank }); draw(); } } }, '+ Tambah baris'), save));
  }

  // Sel foto: kosong -> klik untuk pilih file. Sudah ada foto -> klik untuk pratinjau besar + Ganti / Hapus foto.
  function photoCell(r, c, draw) {
    const pick = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', class: 'sr-only' });
    pick.addEventListener('change', guard(async () => {
      if (!pick.files[0]) return;
      const blob = await compress(pick.files[0], true);
      const fd = new FormData();
      fd.set('photo', blob, 'foto.' + (blob.type === 'image/webp' ? 'webp' : 'jpg'));
      try { r[c.k] = (await api('POST', c.upload, fd)).photo; } catch (e) { throw new Error(Object.values(e.fields || {}).join(' ') || e.message); }
      $('modal').close(); draw(); toast('Foto siap. Tekan Simpan untuk menyimpan.');
    }));
    const box = 'flex h-12 w-20 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-karanba-sand bg-karanba-cream hover:border-karanba-wine';
    if (!r[c.k]) return h('label', { class: box, title: 'Pilih foto' }, icon('image', 'h-5 w-5 text-karanba-wine/50'), pick);
    const preview = () => {
      $('modal').replaceChildren(h('div', 'space-y-4 p-6',
        h('h2', 'display-font text-xl font-bold text-karanba-wine', 'Foto ' + (r.name || 'box')),
        h('img', { src: '/Foto/' + r[c.k], alt: 'Foto ' + (r.name || 'box'), class: 'max-h-[60vh] w-full rounded-2xl bg-white object-contain' }),
        h('div', 'flex flex-wrap justify-end gap-2',
          h('button', { class: C.danger + ' mr-auto', on: { click: () => { r[c.k] = ''; $('modal').close(); draw(); toast('Foto dilepas. Tekan Simpan untuk menyimpan.'); } } }, 'Hapus foto'),
          h('button', { class: C.soft, on: { click: () => $('modal').close() } }, 'Tutup'),
          h('label', { class: C.btn + ' cursor-pointer' }, 'Ganti foto', pick))));
      $('modal').showModal();
    };
    return h('button', { type: 'button', class: box + ' !border-solid !bg-white', title: 'Lihat foto', 'aria-label': 'Lihat foto ' + (r.name || ''), on: { click: preview } },
      h('img', { src: '/Foto/' + r[c.k], alt: '', class: 'h-full w-full object-contain p-0.5' }));
  }

  /* ---------- Snack Box: jenis box + isi box ---------- */
  async function pageSnack() {
    const boxes = await listEditor({
      path: '/api/admin/box-types', title: 'Jenis box',
      desc: 'Kemasan yang dipilih pelanggan di langkah "Pilih jenis box". Tiap box berisi 1 slot minuman + sisa slot untuk snack/buah. Harga per box = harga kemasan + harga isi.',
      fixed: 4,
      blank: { name: '', capacity: 0, price: 0, drink: '', active: false, photo: '' }, // baris kosong = tidak tampil ke pelanggan
      cols: [
        { k: 'photo', label: 'Foto', type: 'photo', upload: '/api/admin/box-types/photo' },
        { k: 'name', label: 'Nama box', w: 'min-w-[9rem]' },
        { k: 'capacity', label: 'Isi (slot)', type: 'number', min: 2, max: 12, w: '!w-20' },
        { label: 'Snack/buah', calc: (r) => r.capacity ? Math.max(0, r.capacity - 1) + ' + 1 minuman' : '–' },
        { k: 'price', label: 'Harga kemasan', type: 'number', min: 0, step: 100, w: '!w-28' },
        { k: 'drink', label: 'Minuman bawaan', w: 'min-w-[8rem]' },
        { k: 'active', label: 'Aktif', type: 'checkbox' }
      ]
    });
    return h('div', 'space-y-6', boxes,
      h('div', '', h('h2', 'display-font text-xl font-bold text-karanba-wine', 'Isi box'),
        h('p', 'text-sm text-stone-500', 'Pilihan snack, minuman, dan buah untuk mengisi Snack Box custom. Harga per item.')),
      await pageMenu('snack'));
  }

  /* ---------- Kurir & Ongkir ---------- */
  function pageShipping() {
    return listEditor({
      path: '/api/admin/couriers', title: 'Kurir & ongkir',
      desc: 'Pilihan kurir di langkah "Data & alamat pengiriman". Ongkir = tarif dasar + tarif per km × jarak dari dapur Karanba ke alamat. Tarif akhir mengikuti tarif kurir saat order dikirim.',
      blank: { name: '', note: '', baseFee: 0, perKm: 0, active: true },
      cols: [
        { k: 'name', label: 'Kurir', w: 'min-w-[9rem]' },
        { k: 'note', label: 'Keterangan', w: 'min-w-[11rem]' },
        { k: 'baseFee', label: 'Tarif dasar', type: 'number', min: 0, step: 500, w: '!w-28' },
        { k: 'perKm', label: 'Per km', type: 'number', min: 0, step: 100, w: '!w-24' },
        { label: 'Contoh 5 km', calc: (r) => rupiah((r.baseFee || 0) + (r.perKm || 0) * 5) },
        { k: 'active', label: 'Aktif', type: 'checkbox' }
      ]
    });
  }

  /* ---------- Pengaturan ---------- */
  async function pageSettings() {
    const s = await api('GET', '/api/admin/settings');
    const ta = h('textarea', { rows: 11, maxlength: 1500, class: C.input + ' font-mono !text-xs leading-5' }); ta.value = s.waTemplate;
    const save = h('button', { class: C.btn }, 'Simpan');
    save.addEventListener('click', guard(async () => { await api('PUT', '/api/admin/settings', { waTemplate: ta.value }); toast('Pengaturan disimpan.'); }));
    return h('div', C.card + ' max-w-2xl space-y-3',
      h('h2', 'font-bold text-karanba-wine', 'Template pesan WhatsApp (halaman utama)'),
      h('p', 'text-xs leading-5 text-stone-500', 'Placeholder: {nama} {kategori} {isi} {harga} {catatan} {foto}. Baris yang placeholder-nya kosong dibuang otomatis. Kosongkan untuk memakai template bawaan.'),
      ta, save);
  }

  /* ---------- mulai ---------- */
  /* ---------- sidebar mini / lebar ---------- */
  function setMini(on) {
    document.documentElement.classList.toggle('sb-mini', on);
    $('sb-toggle').setAttribute('aria-expanded', String(!on));
    try { localStorage.setItem('karanba-sb-mini', on ? '1' : ''); } catch (e) { /* storage diblokir: abaikan */ }
  }
  function focusSearch() { setMini(false); $('nav-search').focus(); }

  function initSidebar() {
    let mini = false;
    try { mini = localStorage.getItem('karanba-sb-mini') === '1'; } catch (e) { /* abaikan */ }
    setMini(mini);
    $('sb-toggle').addEventListener('click', () => setMini(!document.documentElement.classList.contains('sb-mini')));
    $('nav-search-mini').addEventListener('click', focusSearch);
    const s = $('nav-search');
    s.addEventListener('input', () => { navQuery = s.value; drawNav(); });
    s.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const top = navMatches()[0];
        if (top) { location.hash = '#/' + top[0]; s.value = navQuery = ''; drawNav(); s.blur(); }
      } else if (e.key === 'Escape') { s.value = navQuery = ''; drawNav(); s.blur(); }
    });
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && window.matchMedia('(min-width: 1024px)').matches) { e.preventDefault(); focusSearch(); }
    });
  }

  /* ---------- notifikasi (menu perlu perhatian + pesanan terbaru) ---------- */
  async function loadNotif() {
    const d = await api('GET', '/api/admin/dashboard');
    const items = [
      ...d.attention.map((a) => h('li', '', h('button', { class: 'flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-amber-50', on: { click: guard(() => { $('pop-notif').hidePopover(); return openDrawer(a.id); }) } },
        h('span', 'grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-700', icon('alert', 'h-4 w-4')),
        h('span', 'min-w-0 text-sm', h('span', 'block truncate font-semibold', a.name), h('span', 'block text-xs text-amber-800', a.why))))),
      ...d.orders.slice(0, 5).map((o) => h('li', '', h('a', { href: '#/pesanan', class: 'flex items-start gap-3 px-4 py-3 transition hover:bg-emerald-50', on: { click: () => $('pop-notif').hidePopover() } },
        h('span', 'grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700', icon('pesanan', 'h-4 w-4')),
        h('span', 'min-w-0 text-sm', h('span', 'flex items-center gap-2', h('span', 'truncate font-semibold', orderNo(o) + ' · ' + o.name), badge(o.status)), h('span', 'block text-xs text-stone-500', when(o.createdAt) + ' · ' + rupiah(o.total))))))
    ];
    $('notif-list').replaceChildren(...(items.length ? items : [h('li', 'px-4 py-6 text-center text-sm text-stone-500', 'Tidak ada notifikasi.')]));
    $('notif-count').textContent = $('notif-badge').textContent = String(items.length);
    $('notif-dot').classList.toggle('hidden', !d.attention.length && !d.orderStats.diterima);
  }

  async function init() {
    try {
      const me = await api('GET', '/api/admin/me');
      csrf = me.csrf;
      const user = me.email.split('@')[0];
      const name = user.charAt(0).toUpperCase() + user.slice(1);
      document.querySelectorAll('.js-email').forEach((e) => { e.textContent = me.email; });
      document.querySelectorAll('.js-name').forEach((e) => { e.textContent = name; });
      document.querySelectorAll('.js-initials').forEach((e) => { e.textContent = user.slice(0, 2).toUpperCase(); });
    } catch (e) { return; }
    document.querySelectorAll('[data-icon]').forEach((e) => e.replaceWith(icon(e.dataset.icon, e.className)));
    document.querySelectorAll('.js-logout').forEach((b) => b.addEventListener('click', guard(async () => { await api('POST', '/api/admin/logout'); window.location.assign('/admin/login'); })));
    document.querySelectorAll('.js-close-user').forEach((a) => a.addEventListener('click', () => $('pop-user').hidePopover()));
    $('pop-notif').addEventListener('toggle', (e) => { if (e.newState === 'open') guard(loadNotif)(); });
    initSidebar();
    window.addEventListener('hashchange', render);
    render();
    guard(loadNotif)();
  }
  init();
})();
