// ============================================================================
// KARANBA ORDER — aplikasi frontend (vanilla JS, tanpa framework, ±30 KB)
// Alur: Beranda → Menu (Snack/Lunch) → Keranjang → Data & jadwal → Bayar → Status
// Semua akses data/transaksi lewat ./api.js (→ backend Go → PostgreSQL).
// ============================================================================

import { getMenu, quoteShipping, createOrder, createPayment } from './api.js';
import { PAY_METHODS, STORE } from './menuorder-data.js';

// ---------- util ----------
const $ = (sel) => document.querySelector(sel);
const fmt = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clampQty = (n) => Math.max(1, Math.min(99999, parseInt(n, 10) || 1));
const isoDay = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toISOString().slice(0, 10); };
const tint = { minuman: ['#E2EEF6', '#2F5E80'], buah: ['#FCEBD0', '#8A5A12'], snack: ['#F3E4D6', '#7A4A2C'] };
const groupTint = { 'Nasi Box': ['#F1E3CC', '#8A6A44'], 'Bento': ['#E4EEDB', '#4E7A3A'], 'Nasi Kuning': ['#FBEBB0', '#8A5E00'], 'Paket Ulang Tahun': ['#F8DDE4', '#9A3A55'], 'Tumpeng Mini': ['#FCE3C4', '#9A5A12'] };

// ---------- ikon (SVG inline, tanpa request tambahan) ----------
const svg = (d, s = 20, w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  back: svg('<path d="M15 6l-6 6 6 6"/>', 20, 2.2),
  next: svg('<path d="M9 6l6 6-6 6"/>', 18, 2.4),
  bag: svg('<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>', 21),
  cartPlus: svg('<path d="M2 3h3l2.4 11.5h10.8L21 7H6"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M13 9v4M11 11h4"/>', 22),
  check: svg('<path d="M5 12l5 5 9-10"/>', 14, 3),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>', 16, 2.6),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', 17),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 18, 2.2),
  sort: svg('<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>', 14, 2.2),
  truck: svg('<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>', 24),
  store: svg('<path d="M3 10l2-6h14l2 6"/><path d="M4 10v10h16V10M3 10h18"/><path d="M10 20v-5h4v5"/>', 24),
  bowl: (s = 34) => svg('<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7c0-1.5 1-2 1-3M12 7c0-1.5 1-2 1-3M16 7c0-1.5 1-2 1-3"/>', s, 1.5),
  cube: svg('<path d="M3 8l9-4 9 4-9 4z"/><path d="M3 8v8l9 4 9-4V8M12 12v8"/>', 22),
  pin: svg('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', 20),
  route: svg('<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>', 18),
  lock: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', 16),
  gps: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', 15, 2.2),
  drink: svg('<path d="M6 6h12l-1.4 14a1.5 1.5 0 0 1-1.5 1.3H8.9a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M6 10h12M13 6l2-4"/>', 34, 1.6),
  fruit: svg('<circle cx="12" cy="14" r="7"/><path d="M12 7c0-2 1-4 3-4M12 7c-1.5-1.5-4-1.5-5 0"/>', 34, 1.6),
  snack: svg('<path d="M3 16c0-5 4-9 9-9s9 4 9 9z"/><path d="M3 16h18v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 11h.01M13 10h.01M16 12h.01"/>', 34, 1.6),
  wa: svg('<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9.5 9.5c.3 1.6 1.8 3.4 3.5 4l1-1.2 2 .8c-.2 1.2-1.2 2-2.5 1.8-2.8-.5-5-2.7-5.5-5.5C7.8 8.2 8.6 7.2 9.8 7l.8 2z"/>', 20),
  leaf: (w = 20, h = 24, fill = '#4E8A3A') => `<svg width="${w}" height="${h}" viewBox="0 0 20 24" aria-hidden="true"><path d="M18 1C8 2 2 8 3 17c.2 1.6.7 3 1.4 4.2C5 15 9 10 14 7 9.8 10.6 7 15.4 6.2 22.4 14.8 21 19 13 18 1z" fill="${fill}"/></svg>`
};
const catIcon = { minuman: I.drink, buah: I.fruit, snack: I.snack };

// ---------- state ----------
let MENU = null;
const DRAFT_KEY = 'karanba_draft_v1';
const S = {
  screen: 'home', mode: null, tab: 'snack',
  snack: { boxId: 'ekonomis', drink: null, fill: [], cat: 'all', q: '', sort: 0, qty: 10 },
  lunch: { boxId: null, sel: {}, nasi: 0, add: [], qty: 50 },
  cart: { snacks: [], lunches: [] },
  form: { nama: '', wa: '', tgl: '', jam: '', alamat: '', patokan: '', courier: null },
  pay: 'va', sheet: null, busy: false, lastOrder: null
};
// Draf keranjang & data disimpan di browser agar tidak hilang saat halaman ditutup.
// (Data pesanan resmi tetap disimpan backend di PostgreSQL saat order dibuat.)
function saveDraft() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ mode: S.mode, cart: S.cart, form: S.form })); } catch (e) { /* abaikan */ } }
function loadDraft() { try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); if (d) { S.mode = d.mode ?? null; Object.assign(S.cart, d.cart || {}); Object.assign(S.form, d.form || {}); } } catch (e) { /* abaikan */ } }

// ---------- perhitungan ----------
const sBox = (id) => MENU.snackBoxes.find((b) => b.id === id);
const sItem = (id) => MENU.snackItems.find((i) => i.id === id);
const lBox = (id) => MENU.lunchBoxes.find((b) => b.id === id);
const fitOf = (b) => `1 ${b.drinkName} + ${b.cap - 1} snack`;
const snackPrice = (c) => sBox(c.boxId).price + c.items.reduce((a, id) => a + sItem(id).price, 0);
const lunchPrice = (c) => { const b = lBox(c.boxId); return b.price + (b.nasi ? b.nasi[c.nasi][1] : 0) + c.add.reduce((a, k) => a + b.add[k][1], 0); };
const lunchPicks = (c) => lBox(c.boxId).choices.flatMap((g) => c.sel[g.key] || []);

function snackState() {
  const s = S.snack, B = sBox(s.boxId), cap = B.cap, snackCap = cap - 1;
  const items = (s.drink ? [s.drink] : []).concat(s.fill.slice(0, snackCap));
  const remaining = cap - items.length;
  return { B, cap, snackCap, items, remaining, per: snackPrice({ boxId: s.boxId, items }) };
}
function lunchState() {
  const l = S.lunch, B = lBox(l.boxId);
  if (!B) return { B: null, need: 0, got: 0, remaining: 1, per: 0 };
  const need = B.choices.reduce((a, g) => a + g.pick, 0);
  const got = B.choices.reduce((a, g) => a + Math.min(g.pick, (l.sel[g.key] || []).length), 0);
  return { B, need, got, remaining: need - got, per: lunchPrice(l) };
}
function cartLines() {
  return S.cart.snacks.map((c, k) => ({ key: 's' + k, kind: 'Snack Box isi ' + c.size, title: sBox(c.boxId).label + ' · isi ' + c.size, detail: c.items.map((id) => sItem(id).label).join(', '), unit: snackPrice(c), qty: c.qty }))
    .concat(S.cart.lunches.map((c, k) => {
      const b = lBox(c.boxId);
      const extras = (b.nasi && c.nasi ? [b.nasi[c.nasi][0]] : []).concat(c.add.map((i) => b.add[i][0]));
      return { key: 'l' + k, kind: 'Lunch Box', title: b.label, detail: lunchPicks(c).concat(extras).join(', ') || b.desc, unit: lunchPrice(c), qty: c.qty };
    }))
    .map((x) => ({ ...x, total: x.unit * x.qty }));
}
function totals() {
  const lines = cartLines();
  const sub = lines.reduce((a, x) => a + x.total, 0);
  const boxes = lines.reduce((a, x) => a + x.qty, 0);
  const pickup = S.mode === 'pickup';
  const ship = pickup ? { km: null, quotes: [] } : quoteShipping(S.form.alamat);
  const chosen = ship.quotes.find((q) => q.id === S.form.courier) || null;
  const fee = pickup || !chosen ? 0 : chosen.fee;
  return { lines, sub, boxes, pickup, ship, chosen, fee, grand: sub + fee };
}
function missingFields() {
  const f = S.form, t = totals();
  return [!f.nama.trim(), !f.wa.trim(), !f.tgl, !f.jam].concat(t.pickup ? [] : [!f.alamat.trim(), !t.chosen]).filter(Boolean).length;
}
const whenText = () => S.form.tgl && S.form.jam ? new Date(S.form.tgl + 'T00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', pukul ' + S.form.jam.replace(':', '.') : '';

// ---------- komponen kecil ----------
const sec = (title, sub = '') => `<div class="flex flex-col gap-1"><h2 class="h-sec">${title}</h2>${sub ? `<p class="m-0 text-[13px] text-muted">${sub}</p>` : ''}</div>`;
const row = (l, r, strong = false) => `<div class="flex justify-between gap-3 ${strong ? 'items-baseline' : 'text-[13px]'}"><span class="${strong ? 'text-sm font-extrabold' : 'text-muted'}">${l}</span><span class="${strong ? 'text-lg font-extrabold text-brand' : 'font-semibold whitespace-nowrap'}">${r}</span></div>`;
const segs = (n, got) => `<div class="flex gap-1">${Array.from({ length: n }, (_, k) => `<span class="h-1.5 flex-1 rounded-full ${k < got ? 'bg-ok' : 'bg-[#E6D9C4]'}"></span>`).join('')}</div>`;

function qtySection(order, per, qty, note) {
  return `<section class="${order} flex flex-col gap-3 md:order-none">
    ${sec('Pesanan dalam jumlah banyak', note)}
    <div class="card flex flex-col gap-3 p-4">
      <div class="flex items-center justify-between gap-3">
        <div class="flex flex-col"><span class="text-sm font-extrabold">Jumlah box</span><span class="text-xs text-muted">Minimal 1 box</span></div>
        <div class="flex h-11 items-center rounded-full border-[1.5px] border-line-strong">
          <button data-act="qty" data-d="-1" aria-label="Kurangi 1 box" class="grid h-full w-11 place-items-center text-xl font-bold">−</button>
          <input data-qty inputmode="numeric" value="${qty}" aria-label="Jumlah box" class="w-14 bg-transparent text-center text-base font-extrabold outline-none">
          <button data-act="qty" data-d="1" aria-label="Tambah 1 box" class="grid h-full w-11 place-items-center text-xl font-bold text-brand">+</button>
        </div>
      </div>
      <div class="flex flex-col gap-2 border-t border-line pt-3">
        ${row('Harga per box', fmt(per))}${row('Jumlah box', qty.toLocaleString('id-ID') + ' box')}${row('Total pesanan', fmt(per * qty), true)}
      </div>
    </div>
  </section>`;
}

// ---------- HEADER ----------
function renderHeader() {
  const sc = S.screen, n = cartLines().length;
  const showBack = sc !== 'home' && sc !== 'done';
  const stepIdx = { cart: 1, address: 2, payment: 3, done: 4 }[sc];
  const labels = ['Menu', 'Keranjang', S.mode === 'pickup' ? 'Data' : 'Alamat', 'Bayar', 'Status'];
  $('#header').innerHTML = `
  <div class="mx-auto flex max-w-5xl items-center gap-2.5 px-4 py-3 md:px-8">
    ${showBack ? `<button data-act="back" aria-label="Kembali" class="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-white">${I.back}</button>` : ''}
    <a href="#" data-act="home" class="flex flex-1 flex-col" aria-label="Karanba — ke beranda">
      <span class="flex items-end gap-0.5 leading-none"><span class="mb-1.5">${I.leaf()}</span><span class="font-script text-[32px] leading-none text-brand">Karanba</span></span>
      <span class="pl-[22px] text-xs font-semibold text-brand">Spread love through taste</span>
    </a>
    <button data-act="go" data-to="cart" aria-label="Buka keranjang, ${n} menu" class="relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-white">
      ${I.bag}${n ? `<span class="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full border-2 border-cream bg-brand px-1 text-[11px] font-extrabold text-white">${n}</span>` : ''}
    </button>
  </div>
  ${stepIdx ? `<ol aria-label="Tahapan order" class="mx-auto flex max-w-5xl gap-1.5 px-4 pb-3 md:px-8">${labels.map((l, i) => `
    <li class="flex flex-1 flex-col gap-1.5" ${i === stepIdx ? 'aria-current="step"' : ''}><span class="h-1 rounded-full ${i <= stepIdx ? 'bg-brand' : 'bg-[#E6D9C4]'}"></span>
    <span class="text-[11px] ${i === stepIdx ? 'font-extrabold text-brand' : i < stepIdx ? 'font-semibold text-ink' : 'font-semibold text-muted'}">${l}</span></li>`).join('')}</ol>` : ''}`;
}

// ---------- BERANDA ----------
function viewHome() {
  const modes = [
    ['delivery', 'Delivery', 'Diantar ke alamatmu lewat Lalamove, GoSend atau GrabExpress', 'Ongkir sesuai jarak', I.truck, 'bg-sand text-[#6E4A2A]'],
    ['pickup', 'Pick Up', 'Ambil sendiri di Dapur Karanba sesuai jadwal', 'Tanpa ongkir', I.store, 'bg-ok-soft text-ok']
  ];
  return `<div class="flex flex-col gap-6 md:gap-8">
  <section class="relative overflow-hidden rounded-3xl bg-brand px-5 py-6 text-white md:px-10 md:py-10" style="min-height:236px">
    <span class="absolute -top-16 -right-14 size-56 rounded-full bg-white/[.07]"></span>
    <span class="absolute -bottom-12 -left-10 size-32 rounded-full bg-white/[.06]"></span>
    <div class="relative flex max-w-[58%] flex-col gap-2.5 md:max-w-md">
      <span class="self-start rounded-xl bg-white/15 px-2.5 py-1 text-[11px] font-extrabold tracking-wider uppercase">Catering &amp; Gift Box</span>
      <h1 class="m-0 text-[22px] leading-tight font-extrabold md:text-4xl">Snack box &amp; nasi box untuk setiap momen</h1>
      <p class="m-0 text-[13px] leading-relaxed text-white/90 md:text-base">Isi box bisa kamu atur sendiri. Pesan satuan sampai ratusan box.</p>
      <span class="font-script text-xl text-[#F6E3B4] md:text-2xl">Spread love through taste</span>
    </div>
    <div aria-hidden="true" class="absolute right-3.5 bottom-4.5 h-[150px] w-[140px] origin-bottom-right md:right-12 md:bottom-8 md:scale-[1.6]">
      <span class="absolute bottom-0 left-2 h-[62px] w-[118px] rounded-[10px] bg-[#C49A6C] shadow-lg"></span>
      <span class="absolute bottom-[22px] left-5 size-[22px] rounded-full bg-[#F5E3A8]"></span>
      <span class="absolute bottom-[58px] left-[22px] h-[52px] w-[104px] rounded-[10px] shadow-lg" style="background:linear-gradient(#F6F1E4 58%,#2E9C8A 58%)"></span>
      <span class="absolute bottom-[102px] left-[34px] h-[44px] w-[82px] rounded-[10px] shadow-lg" style="background:linear-gradient(#fff 36%,#E8C6D1 36%,#E8C6D1 64%,#fff 64%)"></span>
      <span class="absolute -top-2.5 -right-1">${I.leaf(26, 30, '#7FB069')}</span>
    </div>
  </section>

  <section class="flex flex-col gap-3">
    ${sec('Pesanan mau diambil bagaimana?', 'Pilih salah satu untuk mulai pesan.')}
    <div class="grid grid-cols-2 gap-2.5 md:gap-4">
      ${modes.map(([id, label, sub, tag, icon, tagCls]) => {
        const on = S.mode === id;
        return `<button data-act="mode" data-id="${id}" aria-pressed="${on}" class="pick flex flex-col gap-1.5 p-3.5 md:p-5">
          <span class="flex items-center justify-between"><span class="grid size-11 place-items-center rounded-2xl ${on ? 'bg-brand text-white' : 'bg-sand text-brand'}">${icon}</span><span class="radio"></span></span>
          <span class="text-base font-extrabold">${label}</span>
          <span class="text-xs leading-snug text-muted">${sub}</span>
          <span class="mt-0.5 self-start rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${tagCls}">${tag}</span>
        </button>`;
      }).join('')}
    </div>
  </section>

  <div class="grid gap-4 md:grid-cols-2">
    <section class="flex flex-col gap-2.5 rounded-2xl bg-sand p-4">
      <h2 class="m-0 text-[15px] font-extrabold">Cara pesan</h2>
      <ol class="m-0 grid list-none grid-cols-3 gap-2 p-0">
        ${['Pilih &amp; susun box', 'Isi data &amp; jadwal', 'Bayar, lalu pantau status'].map((l, i) => `<li class="flex flex-col items-center gap-1.5 text-center"><span class="grid size-8 place-items-center rounded-full bg-white text-sm font-extrabold text-brand">${i + 1}</span><span class="text-xs leading-snug font-bold">${l}</span></li>`).join('')}
      </ol>
    </section>
    <section class="card flex flex-col gap-3 p-4">
      <h2 class="m-0 text-sm font-extrabold tracking-wider uppercase">Customer Center</h2>
      <p class="m-0 flex items-center gap-3 text-sm"><span class="text-[#8A2A2A]">${I.pin}</span>${STORE.area}</p>
      <a href="https://wa.me/${STORE.whatsapp}" target="_blank" rel="noopener" class="flex min-h-11 items-center gap-3 text-sm font-extrabold text-ink"><span class="text-[#1E9E4A]">${I.wa}</span>${STORE.whatsappText} (Tanya Admin)</a>
      <p class="m-0 flex items-center gap-3 text-sm"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#9A4A16"/><path d="M12 6.5V12l3.5 2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>Buka setiap hari: ${STORE.hours}</p>
    </section>
  </div>
</div>`;
}

// ---------- MENU: tab ----------
function viewMenu() {
  const tab = (id, label) => `<button role="tab" aria-selected="${S.tab === id}" data-act="tab" data-id="${id}" class="h-13 flex-1 rounded-full border-[1.5px] text-base font-extrabold ${S.tab === id ? 'border-brand bg-brand text-white' : 'border-[#E2CFAE] bg-white text-ink'}">${label}</button>`;
  return `<div class="flex flex-col gap-5">
    <div role="tablist" aria-label="Jenis menu" class="flex gap-2.5 md:max-w-md">${tab('snack', 'Snack Box')}${tab('lunch', 'Lunch Box')}</div>
    ${S.tab === 'snack' ? viewSnack() : viewLunch()}
  </div>`;
}
const twoCol = 'flex flex-col gap-6 md:grid md:grid-cols-[minmax(0,1fr)_320px] md:items-start';
const leftCol = 'contents md:flex md:min-w-0 md:flex-col md:gap-6';
const rightCol = 'contents md:sticky md:top-24 md:flex md:flex-col md:gap-5 md:rounded-3xl md:bg-sand md:p-4';

// ---------- SNACK BOX ----------
function viewSnack() {
  const s = S.snack, st = snackState();
  const boxes = MENU.snackBoxes.map((b) => `
    <button data-act="s-box" data-id="${b.id}" aria-pressed="${s.boxId === b.id}" class="pick flex flex-col gap-1 p-2.5 pb-3">
      <span class="relative mb-1.5 block h-24 rounded-xl border border-[#E6D9C4]" style="background:${b.bg}">
        <span class="absolute top-3 left-3 size-[26px] rounded-full border border-black/10" style="background:${b.st}"></span>
        <span class="absolute right-2 bottom-2 rounded-xl border border-[#E6D9C4] bg-white px-2 py-0.5 text-xs font-extrabold">Isi ${b.cap}</span>
      </span>
      <span class="text-[15px] font-extrabold">${b.label}</span>
      <span class="text-xs leading-snug text-muted">${fitOf(b)}</span>
      <span class="mt-auto text-[15px] font-extrabold text-brand">${fmt(b.price)}</span>
    </button>`).join('');
  const slotRow = (id, kind, act, idx) => { const it = sItem(id); return `
    <div class="flex min-h-14 items-center gap-3 border-b border-[#F1E8DA]">
      <span class="grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold" style="background:${tint[it.cat][0]};color:${tint[it.cat][1]}">${it.label[0]}</span>
      <span class="flex min-w-0 flex-1 flex-col"><span class="text-sm font-bold">${it.label}</span><span class="text-xs text-muted">${kind} · ${fmt(it.price)}</span></span>
      <button data-act="${act}" data-i="${idx}" aria-label="Hapus ${it.label} dari box" class="grid size-11 place-items-center text-[#A33A2A]">${I.x}</button>
    </div>`; };
  const emptyRow = (title, sub, cat) => `
    <button data-act="s-cat" data-id="${cat}" class="flex min-h-14 items-center gap-3 border-b border-[#F1E8DA] text-left">
      <span class="grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-[#C9A97C] text-lg font-bold text-[#8A6A44]">+</span>
      <span class="flex flex-col"><span class="text-sm font-bold">${title}</span><span class="text-xs text-muted">${sub}</span></span>
    </button>`;
  const slots = [s.drink ? slotRow(s.drink, 'Minuman', 's-undrink', 0) : emptyRow('Pilih minuman', 'Slot minuman: 1 ' + st.B.drinkName, 'minuman')]
    .concat(Array.from({ length: st.snackCap }, (_, k) => s.fill[k] ? slotRow(s.fill[k], 'Snack', 's-unfill', k) : emptyRow('Pilih snack atau buah', `Slot snack ${k + 1} dari ${st.snackCap} masih kosong`, 'snack'))).join('');

  return `<div class="${twoCol}">
  <div class="${leftCol}">
    <section class="order-1 flex flex-col gap-3 md:order-none">
      ${sec('Pilih jenis box')}
      <div class="grid grid-cols-2 gap-2.5 lg:grid-cols-4">${boxes}</div>
    </section>
    <section class="order-3 flex flex-col gap-3 md:order-none">
      ${sec('Pilih menu favorit')}
      <label class="flex h-12 items-center gap-2.5 rounded-xl border-[1.5px] border-line bg-white px-3.5 text-muted">${I.search}
        <input type="search" data-q value="${esc(s.q)}" placeholder="Cari lemper, minuman, buah…" aria-label="Cari menu" class="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"></label>
      <div class="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">${[['all', 'Semua'], ['snack', 'Snack'], ['minuman', 'Minuman'], ['buah', 'Buah']].map(([id, l]) => `<button data-act="s-cat" data-id="${id}" aria-pressed="${s.cat === id}" class="chip shrink-0">${l}</button>`).join('')}</div>
      <div id="items-area">${snackItemsHtml()}</div>
    </section>
  </div>
  <div class="${rightCol}">
    <section class="card order-2 flex flex-col gap-3 p-4 md:order-none">
      <div class="flex items-center justify-between gap-2"><h2 class="m-0 text-base font-extrabold">Isi box pilihanmu</h2><span class="${st.remaining ? 'badge-warn' : 'badge-ok'}">${st.remaining ? `${st.items.length}/${st.cap} item` : `Lengkap ${st.cap}/${st.cap}`}</span></div>
      <div class="flex items-center gap-3 rounded-xl bg-sand px-3 py-2.5">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-brand">${I.cube}</span>
        <span class="flex flex-col"><span class="text-[15px] font-extrabold">${st.B.label} · Isi ${st.cap} item</span><span class="text-xs text-body">${fitOf(st.B)}${st.B.drinkIds ? '' : ' (minuman bebas pilih)'}</span></span>
      </div>
      ${segs(st.cap, st.items.length)}
      <div class="flex flex-col">${slots}</div>
      ${row('Harga ' + st.B.label, fmt(st.B.price))}
      <div class="border-t border-line pt-2.5">${row('Subtotal per box', fmt(st.per), true)}</div>
      <p class="m-0 text-xs leading-relaxed text-muted">1 slot minuman + ${st.snackCap} slot snack/buah. Snack yang sama boleh dipilih lebih dari sekali.</p>
    </section>
    ${qtySection('order-4', st.per, s.qty, 'Isi box di atas berlaku untuk semua box di pesanan ini.')}
  </div>
</div>`;
}
function snackItemsHtml() {
  const s = S.snack, st = snackState();
  const q = s.q.trim().toLowerCase();
  let list = MENU.snackItems.filter((i) => (s.cat === 'all' || i.cat === s.cat) && (!q || (i.label + ' ' + i.desc + ' ' + i.cat).toLowerCase().includes(q)));
  if (s.sort === 1) list = [...list].sort((a, b) => a.price - b.price);
  if (s.sort === 2) list = [...list].sort((a, b) => b.price - a.price);
  const cards = list.map((i) => {
    const count = st.items.filter((x) => x === i.id).length;
    let can, label;
    if (i.cat === 'minuman') {
      if (st.B.drinkIds && !st.B.drinkIds.includes(i.id)) { can = false; label = 'Tidak untuk box ini'; }
      else if (s.drink === i.id) { can = false; label = 'Sudah dipilih'; }
      else { can = true; label = s.drink ? 'Ganti minuman' : '+ Tambahkan'; }
    } else { can = s.fill.length < st.snackCap; label = can ? '+ Tambahkan' : 'Slot snack penuh'; }
    return `<div class="flex flex-col gap-1 rounded-2xl border-[1.5px] bg-white p-2.5 ${count ? 'border-brand' : 'border-line'}">
      <span class="relative mb-1 grid h-24 place-items-center rounded-xl" style="background:${tint[i.cat][0]};color:${tint[i.cat][1]}">${catIcon[i.cat]}
        ${count ? `<span class="absolute top-2 right-2 rounded-xl bg-brand px-2 py-0.5 text-xs font-extrabold text-white">${count}× di box</span>` : ''}</span>
      <span class="text-[15px] leading-tight font-extrabold">${i.label}</span>
      <span class="text-xs leading-snug text-muted">${i.desc}</span>
      <span class="mt-auto text-[15px] font-extrabold text-brand">${fmt(i.price)}</span>
      <button data-act="s-add" data-id="${i.id}" ${can ? '' : 'disabled'} aria-label="${label} — ${i.label}" class="mt-1.5 h-10 rounded-xl text-[13px] font-extrabold ${can ? 'bg-ink text-white' : 'bg-[#EDE3D3] text-muted'}">${label}</button>
    </div>`;
  }).join('');
  return `<div class="flex items-center justify-between gap-2"><span class="text-[13px] text-muted">${list.length} menu ditemukan</span>
      <button data-act="s-sort" class="flex h-9 items-center gap-1.5 px-1 text-[13px] font-bold">${['Harga per item', 'Termurah', 'Termahal'][s.sort]} ${I.sort}</button></div>
    ${list.length ? `<div class="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-3">${cards}</div>` : `<p class="mt-3 rounded-2xl border-[1.5px] border-dashed border-line-strong p-5 text-center text-[13px] text-muted">Menu tidak ditemukan. Coba kata lain atau pilih “Semua”.</p>`}`;
}

// ---------- LUNCH BOX ----------
function viewLunch() {
  const l = S.lunch, st = lunchState();
  if (!st.B) {
    const groups = [...new Set(MENU.lunchBoxes.map((b) => b.group))];
    return `<section class="flex flex-col gap-4">
      ${sec('Pilih jenis Lunch Box', 'Ketuk salah satu box untuk mulai memilih isinya.')}
      ${groups.map((g) => `<div class="flex flex-col gap-2">
        <span class="text-xs font-extrabold tracking-wider text-muted uppercase">${g}</span>
        <div class="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4">
        ${MENU.lunchBoxes.filter((b) => b.group === g).map((b) => `
          <button data-act="l-box" data-id="${b.id}" aria-pressed="false" class="pick flex flex-col gap-1 p-2.5 pb-3">
            <span class="mb-1.5 grid h-[76px] place-items-center rounded-xl" style="background:${groupTint[g][0]};color:${groupTint[g][1]}">${I.bowl()}</span>
            <span class="text-[15px] font-extrabold">${b.label}</span>
            <span class="text-xs leading-snug text-muted">${b.desc}</span>
            <span class="mt-auto text-[15px] font-extrabold text-brand">${fmt(b.price)}</span>
            <span class="text-[11px] text-muted">${b.include || 'termasuk alat makan'}</span>
          </button>`).join('')}
        </div></div>`).join('')}
    </section>`;
  }
  const B = st.B;
  const picked = lunchPicks(l);
  const choices = B.choices.map((g) => {
    const cur = l.sel[g.key] || [], full = cur.length >= g.pick;
    return `<div class="flex flex-col gap-2 border-t border-[#F1E8DA] pt-3">
      <div class="flex items-center justify-between gap-2"><span class="text-sm font-extrabold">${g.title}</span><span class="${full ? 'badge-ok' : 'badge-warn'} !text-[11px]">${full ? 'Lengkap' : 'Pilih'} ${g.pick > 1 ? cur.length + '/' + g.pick : '1'}</span></div>
      <div class="flex flex-wrap gap-2">${g.options.map((o, i) => { const on = cur.includes(o); const dis = !on && full && g.pick > 1;
        return `<button data-act="l-opt" data-g="${g.key}" data-i="${i}" aria-pressed="${on}" ${dis ? 'disabled' : ''} class="chip">${o}</button>`; }).join('')}</div>
    </div>`;
  }).join('');
  const nasi = B.nasi ? `<div class="flex flex-col gap-2"><span class="text-sm font-extrabold">${B.nasiTitle || 'Ganti nasi (+Rp 1.500 / box)'}</span>
    <div class="grid grid-cols-2 gap-2">${B.nasi.map(([label, price], k) => `<button data-act="l-nasi" data-i="${k}" aria-pressed="${l.nasi === k}" class="pick flex min-h-13 items-center gap-2.5 px-3 py-2.5">
      <span class="radio !size-[18px]"></span><span class="flex flex-col"><span class="text-[13px] font-bold">${label}</span><span class="text-[11px] text-muted">${price ? '+' + fmt(price) : k === 0 ? 'Standar' : 'Tanpa biaya'}</span></span></button>`).join('')}</div></div>` : '';
  const addons = `<div class="flex flex-col"><span class="mb-1 text-sm font-extrabold">Add-on <span class="text-xs font-medium text-muted">(opsional, per box)</span></span>
    ${B.add.map(([label, price, note], k) => { const on = l.add.includes(k); return `<button data-act="l-add" data-i="${k}" aria-pressed="${on}" class="flex min-h-12 items-center gap-3 border-b border-[#F1E8DA] text-left">
      <span class="grid size-[22px] shrink-0 place-items-center rounded-md ${on ? 'bg-brand text-white' : 'border-2 border-[#C9B79C]'}">${on ? I.check : ''}</span>
      <span class="flex flex-1 flex-col"><span class="text-sm font-semibold">${label}</span>${note ? `<span class="text-[11px] text-muted">${note}</span>` : ''}</span>
      <span class="text-[13px] font-extrabold whitespace-nowrap">+${fmt(price)}</span></button>`; }).join('')}</div>`;
  const breakdown = [[B.label, fmt(B.price)]]
    .concat(B.nasi && B.nasi[l.nasi][1] ? [['Ganti ke ' + B.nasi[l.nasi][0].toLowerCase(), '+' + fmt(B.nasi[l.nasi][1])]] : [])
    .concat(l.add.map((k) => [B.add[k][0], '+' + fmt(B.add[k][1])]));
  const gt = groupTint[B.group];

  return `<div class="${twoCol}">
  <div class="${leftCol}">
    <section class="order-1 flex flex-col gap-2.5 md:order-none">
      <div class="flex items-center justify-between"><h2 class="h-sec">Lunch box pilihanmu</h2><span class="flex items-center gap-1 text-xs font-bold text-ok">${I.check}Terpilih</span></div>
      <button data-act="l-clear" aria-label="${B.label} terpilih. Ketuk untuk melihat semua jenis box" aria-pressed="true" class="pick flex items-center gap-3 p-3">
        <span class="grid size-16 shrink-0 place-items-center rounded-2xl" style="background:${gt[0]};color:${gt[1]}">${I.bowl(30)}</span>
        <span class="flex min-w-0 flex-col gap-0.5"><span class="text-[11px] font-extrabold tracking-wide text-muted uppercase">${B.group}</span>
        <span class="text-[17px] font-extrabold">${B.label}</span><span class="text-xs leading-snug text-muted">${B.desc}</span>
        <span class="text-[15px] font-extrabold text-brand">${fmt(B.price)} <span class="text-[11px] font-medium text-muted">· ${B.include || 'termasuk alat makan'}</span></span></span>
      </button>
    </section>
    <section class="card order-2 flex flex-col gap-3.5 p-4 md:order-none">
      <div class="flex items-center justify-between gap-2"><h2 class="m-0 text-base font-extrabold">Isi ${B.label}</h2><span class="${st.remaining ? 'badge-warn' : 'badge-ok'}">${st.need === 0 ? 'Menu tetap' : st.remaining ? `${st.got}/${st.need} pilihan` : 'Lengkap'}</span></div>
      ${st.need ? segs(st.need, st.got) : ''}
      <div class="flex flex-col gap-2"><span class="text-[13px] font-extrabold">Sudah termasuk</span>
        <div class="flex flex-wrap gap-1.5">${B.fixed.map((f) => `<span class="flex items-center gap-1.5 rounded-lg bg-sand px-2.5 py-1.5 text-xs font-semibold"><span class="text-ok">${I.check}</span>${f}</span>`).join('')}</div></div>
      ${choices}
    </section>
    <section class="card order-3 flex flex-col gap-3.5 p-4 md:order-none">${nasi}${addons}</section>
  </div>
  <div class="${rightCol}">
    <section class="card order-4 flex flex-col gap-2.5 p-4 md:order-none">
      <div class="flex items-center gap-3 rounded-xl bg-sand px-3 py-2.5"><span class="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-brand">${I.bowl(22)}</span>
        <span class="flex min-w-0 flex-col"><span class="text-[15px] font-extrabold">${B.label} · ${fmt(B.price)}</span><span class="text-xs leading-snug text-body">${picked.length ? picked.join(' · ') : st.need ? 'Belum ada lauk dipilih' : B.desc}</span></span></div>
      <h2 class="mt-1 mb-0 text-[15px] font-extrabold">Rincian harga per box</h2>
      ${breakdown.map(([a, b]) => row(a, b)).join('')}
      <div class="border-t border-line pt-2.5">${row('Subtotal per box', fmt(st.per), true)}</div>
    </section>
    ${qtySection('order-5', st.per, l.qty, 'Pilihan menu di atas berlaku untuk semua box di pesanan ini.')}
  </div>
</div>`;
}

// ---------- KERANJANG ----------
function viewCart() {
  const t = totals();
  const lines = t.lines.map((x) => `
    <div class="card flex flex-col gap-2.5 p-3.5">
      <div class="flex justify-between gap-2.5"><div class="flex min-w-0 flex-col gap-0.5">
        <span class="text-[11px] font-extrabold tracking-wide text-brand uppercase">${x.kind}</span>
        <span class="text-[15px] font-extrabold">${x.title}</span><span class="text-xs leading-relaxed text-muted">${x.detail}</span><span class="text-xs text-muted">${fmt(x.unit)} / box</span></div>
        <button data-act="c-del" data-k="${x.key}" aria-label="Hapus ${x.title}" class="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-[#8A3B2E]">${I.trash}</button></div>
      <div class="flex items-center justify-between">
        <div class="flex h-10 items-center rounded-xl border-[1.5px] border-line-strong">
          <button data-act="c-qty" data-k="${x.key}" data-d="-10" aria-label="Kurangi 10" class="grid h-full w-10 place-items-center text-lg font-bold">−</button>
          <span class="min-w-11 text-center text-sm font-extrabold">${x.qty}</span>
          <button data-act="c-qty" data-k="${x.key}" data-d="10" aria-label="Tambah 10" class="grid h-full w-10 place-items-center text-lg font-bold text-brand">+</button></div>
        <span class="text-base font-extrabold">${fmt(x.total)}</span></div>
    </div>`).join('');
  return `<div class="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,1fr)_320px] md:items-start md:gap-6">
    <div class="flex min-w-0 flex-col gap-3">
      <h1 class="m-0 text-xl font-extrabold">Keranjang</h1>
      ${t.lines.length ? lines : `<p class="m-0 rounded-2xl border border-dashed border-line-strong bg-white px-4 py-6 text-center text-sm text-muted">Keranjang masih kosong. Mulai dari Snack Box atau Lunch Box.</p>`}
      <div class="grid grid-cols-2 gap-2.5">
        <button data-act="tab-go" data-id="snack" class="min-h-13 rounded-2xl border-[1.5px] border-dashed border-[#C9A97C] px-3 text-[13px] font-bold">+ Snack Box lain</button>
        <button data-act="tab-go" data-id="lunch" class="min-h-13 rounded-2xl border-[1.5px] border-dashed border-[#C9A97C] px-3 text-[13px] font-bold">+ Tambah Lunch Box</button>
      </div>
    </div>
    <section class="card flex flex-col gap-2.5 p-4 md:sticky md:top-28">
      <h2 class="m-0 text-[15px] font-extrabold">Ringkasan</h2>
      ${row('Total item', t.boxes.toLocaleString('id-ID') + ' box')}${row('Subtotal', fmt(t.sub))}${row('Ongkos kirim', t.pickup ? 'Pick up, tanpa ongkir' : 'Dihitung setelah alamat')}
    </section>
  </div>`;
}

// ---------- DATA & ALAMAT ----------
function courierHtml() {
  const t = totals();
  const ok = t.ship.km !== null;
  const kmTxt = ok ? t.ship.km.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' km' : '';
  const list = (ok ? t.ship.quotes : MENU_COURIERS_PLACEHOLDER()).map((c) => {
    const on = S.form.courier === c.id;
    return `<button data-act="courier" data-id="${c.id}" aria-pressed="${on}" ${ok ? '' : 'disabled'} class="pick flex min-h-16 items-center gap-2.5 p-3 ${ok ? '' : 'opacity-55'}">
      <span class="radio"></span><span class="grid size-9 shrink-0 place-items-center rounded-xl text-base font-extrabold text-white" style="background:${c.color}">${c.mark}</span>
      <span class="flex min-w-0 flex-1 flex-col gap-0.5"><span class="text-sm font-extrabold">${c.label}</span><span class="text-xs text-muted">${c.sub}${ok ? ' · ±' + c.eta + ' menit' : ''}</span>
      ${c.id === 'lalamove' && t.boxes >= 50 ? '<span class="mt-0.5 self-start rounded-md bg-ok-soft px-2 py-0.5 text-[11px] font-extrabold text-ok">Disarankan untuk pesanan besar</span>' : ''}</span>
      <span class="text-[15px] font-extrabold whitespace-nowrap">${ok ? fmt(c.fee) : '—'}</span></button>`;
  }).join('');
  return `<div class="flex items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-bold ${ok ? 'bg-ok-soft text-ok' : 'bg-cream text-muted'}">${I.route}<span>${ok ? 'Jarak dari dapur Karanba: ' + kmTxt : 'Isi alamat dulu untuk menghitung ongkir'}</span></div>${list}`;
}
const MENU_COURIERS_PLACEHOLDER = () => quoteShipping('placeholder-alamat').quotes;

function viewAddress() {
  const f = S.form, pickup = S.mode === 'pickup';
  return `<div class="mx-auto flex w-full max-w-xl flex-col gap-3.5">
    <h1 class="m-0 text-xl font-extrabold">${pickup ? 'Data &amp; jadwal pengambilan' : 'Data &amp; alamat pengiriman'}</h1>
    <section class="card flex flex-col gap-3 p-4">
      <h2 class="m-0 text-[15px] font-extrabold">Pemesan</h2>
      <label class="label">Nama lengkap<input data-field="nama" value="${esc(f.nama)}" placeholder="Nama pemesan" autocomplete="name" class="field"></label>
      <label class="label">No. WhatsApp<input data-field="wa" type="tel" value="${esc(f.wa)}" placeholder="08xx xxxx xxxx" autocomplete="tel" class="field"></label>
    </section>
    <section class="card flex flex-col gap-3 p-4">
      <h2 class="m-0 text-[15px] font-extrabold">${pickup ? 'Jadwal ambil' : 'Jadwal tiba'}</h2>
      <div class="grid grid-cols-2 gap-2.5">
        <label class="label min-w-0">Tanggal acara<input data-field="tgl" type="date" min="${isoDay(1)}" value="${esc(f.tgl)}" class="field"></label>
        <label class="label min-w-0">${pickup ? 'Jam ambil' : 'Jam tiba'}<input data-field="jam" type="time" value="${esc(f.jam)}" class="field"></label>
      </div>
    </section>
    ${pickup ? `<section class="card flex flex-col gap-2.5 p-4">
      <h2 class="m-0 text-[15px] font-extrabold">Lokasi pengambilan</h2>
      <div class="flex items-start gap-3"><span class="grid size-10 shrink-0 place-items-center rounded-xl bg-sand text-brand">${I.pin}</span>
        <span class="flex flex-col gap-0.5"><span class="text-sm font-extrabold">${STORE.name}</span><span class="text-[13px] text-muted">${STORE.area}</span><span class="text-[13px] font-bold text-ok">Tanpa ongkir</span></span></div>
      <p class="m-0 rounded-xl bg-cream px-3 py-2.5 text-xs leading-relaxed text-body">Tunjukkan nomor pesanan saat mengambil. Kami kabari lewat WhatsApp saat pesanan siap.</p>
    </section>` : `
    <section class="card flex flex-col gap-3 p-4">
      <div class="flex items-center justify-between"><h2 class="m-0 text-[15px] font-extrabold">Alamat</h2>
        <button data-act="gps" class="flex h-9 items-center gap-1.5 px-2 text-xs font-bold text-brand">${I.gps}Pakai lokasi saya</button></div>
      <label class="label">Alamat lengkap<textarea data-field="alamat" rows="3" placeholder="Jalan, nomor, RT/RW, kelurahan, kecamatan, kota" class="field !h-auto resize-none py-3">${esc(f.alamat)}</textarea></label>
      <label class="label"><span>Patokan / catatan untuk kurir <span class="font-medium text-muted">(opsional)</span></span><input data-field="patokan" value="${esc(f.patokan)}" placeholder="Mis. gedung B lantai 3, titip satpam" class="field"></label>
    </section>
    <section class="card flex flex-col gap-3 p-4">
      <h2 class="m-0 text-[15px] font-extrabold">Pengiriman</h2>
      <div id="courier-box" class="flex flex-col gap-3">${courierHtml()}</div>
      <p class="m-0 text-xs leading-relaxed text-muted">Ongkir dihitung dari jarak dapur Karanba ke alamat. Tarif akhir mengikuti tarif kurir saat order dikirim.</p>
    </section>`}
  </div>`;
}

// ---------- PEMBAYARAN ----------
function viewPayment() {
  const t = totals(), f = S.form;
  return `<div class="mx-auto flex w-full max-w-xl flex-col gap-3.5">
    <h1 class="m-0 text-xl font-extrabold">Pembayaran</h1>
    <section class="card flex flex-col gap-1.5 p-4">
      <div class="flex items-center justify-between"><h2 class="m-0 text-[15px] font-extrabold">${t.pickup ? 'Diambil di' : 'Dikirim ke'}</h2><button data-act="go" data-to="address" class="py-2 text-[13px] font-bold text-brand">Ubah</button></div>
      <span class="text-sm font-bold">${esc(f.nama)} · ${esc(f.wa)}</span>
      <span class="text-[13px] leading-relaxed text-muted">${t.pickup ? STORE.name + ' · ' + STORE.area : esc(f.alamat)}</span>
      <span class="text-[13px] font-bold text-ok">${whenText()}</span>
      ${t.pickup ? '' : `<span class="text-[13px] text-body">Kurir: <b>${t.chosen ? t.chosen.label : '-'}</b></span>`}
    </section>
    <section class="card flex flex-col gap-2 p-4">
      <h2 class="m-0 text-[15px] font-extrabold">Pesanan</h2>
      ${t.lines.map((x) => `<div class="flex justify-between gap-2.5 text-[13px]"><span class="text-body">${x.title} × ${x.qty}</span><span class="font-bold whitespace-nowrap">${fmt(x.total)}</span></div>`).join('')}
      ${row(t.pickup ? 'Pick up (tanpa ongkir)' : `Ongkir ${t.chosen ? t.chosen.label : ''} (${t.ship.km !== null ? t.ship.km.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' km' : '-'})`, fmt(t.fee))}
      <div class="border-t border-line pt-2">${row('Total bayar', fmt(t.grand), true)}</div>
    </section>
    <section class="flex flex-col gap-2.5">
      <h2 class="m-0 text-[15px] font-extrabold">Metode pembayaran</h2>
      ${PAY_METHODS.map(([id, label, sub]) => `<button data-act="pay" data-id="${id}" aria-pressed="${S.pay === id}" class="pick flex min-h-16 items-center gap-3 p-3.5"><span class="radio"></span><span class="flex flex-col"><span class="text-sm font-extrabold">${label}</span><span class="text-xs text-muted">${sub}</span></span></button>`).join('')}
    </section>
    <p class="m-0 flex items-start gap-2 text-xs leading-relaxed text-body"><span class="mt-0.5 text-ok">${I.lock}</span>Pembayaran diproses lewat payment gateway. Status pesanan otomatis berubah setelah pembayaran terverifikasi.</p>
  </div>`;
}

// ---------- STATUS ----------
function viewDone() {
  const o = S.lastOrder;
  if (!o) return `<p class="py-20 text-center text-muted">Belum ada pesanan.</p>`;
  const tl = [['Pesanan diterima', 'Tersimpan di sistem'], ['Pembayaran terverifikasi', 'Otomatis dari payment gateway'], ['Sedang disiapkan', 'Dapur memproses pesanan']]
    .concat(o.pickup ? [['Siap diambil', 'Kami kabari lewat WhatsApp'], ['Selesai', 'Pesanan sudah diambil']] : [['Dalam pengiriman', 'Kurir menuju alamat'], ['Selesai', 'Pesanan tiba']]);
  return `<div class="mx-auto flex w-full max-w-xl flex-col gap-3.5">
    <div class="flex flex-col items-center gap-2 pt-5 text-center">
      <span class="grid size-18 place-items-center rounded-full bg-ok-soft text-ok">${svg('<path d="M5 12l5 5 9-10"/>', 36, 2.6)}</span>
      <h1 class="m-0 text-[21px] font-extrabold">Pembayaran berhasil</h1>
      <span class="text-[13px] text-muted">No. pesanan <b class="text-ink">${o.orderNo}</b></span>
    </div>
    <section class="card p-4">
      <h2 class="mt-0 mb-3 text-[15px] font-extrabold">Status pesanan</h2>
      <ol class="m-0 list-none p-0">${tl.map(([a, b], k) => `<li class="flex gap-3">
        <div class="flex w-5 flex-col items-center"><span class="size-4 shrink-0 rounded-full ${k < 2 ? 'bg-ok' : k === 2 ? 'border-4 border-brand bg-white' : 'border-2 border-line-strong'}"></span>
        <span class="min-h-4.5 w-0.5 flex-1 ${k === tl.length - 1 ? '' : k < 2 ? 'bg-ok' : 'bg-[#E6D9C4]'}"></span></div>
        <div class="flex flex-col pb-3.5"><span class="text-sm ${k <= 2 ? 'font-extrabold' : 'font-semibold text-muted'}">${a}</span><span class="text-xs text-muted">${b}</span></div></li>`).join('')}</ol>
    </section>
    <section class="card flex flex-col gap-1.5 p-4">
      <span class="text-[13px] text-muted">${o.pickup ? 'Jadwal ambil' : 'Tiba'}</span>
      <span class="text-sm font-bold">${o.when}</span>
      <span class="text-[13px] leading-relaxed text-muted">${o.place}</span>
      <div class="mt-1.5">${row('Total dibayar', fmt(o.grand), true)}</div>
    </section>
  </div>`;
}

// ---------- BAR BAWAH ----------
function renderBar() {
  const sc = S.screen;
  let html = '';
  const wrap = (inner) => `<div class="border-t border-line bg-white/95 shadow-[0_-6px_20px_rgba(43,27,23,.06)] backdrop-blur" style="padding-bottom:env(safe-area-inset-bottom)"><div class="mx-auto max-w-5xl px-4 pt-3 pb-4 md:px-8">${inner}</div></div>`;
  const nextBtn = (ok, label, blocked, act, to) => ok
    ? `<button data-act="${act}" ${to ? `data-to="${to}"` : ''} class="btn-primary shrink-0">${label}</button>`
    : `<button disabled class="btn-primary shrink-0">${blocked}</button>`;
  const sum = (hint, total) => `<div class="flex min-w-0 flex-1 flex-col"><span class="text-xs text-muted">${hint}</span><span class="text-lg font-extrabold">${total}</span></div>`;
  if (sc === 'menu') {
    const st = S.tab === 'snack' ? snackState() : lunchState();
    const qty = S.tab === 'snack' ? S.snack.qty : S.lunch.qty;
    const ok = st.remaining === 0;
    const hint = S.tab === 'lunch' && !st.B ? 'Pilih jenis lunch box dulu' : !ok ? (S.tab === 'snack' ? `Isi ${st.remaining} item lagi untuk lanjut` : `Pilih ${st.remaining} menu lagi untuk lanjut`) : `${qty.toLocaleString('id-ID')} box × ${fmt(st.per)}`;
    html = wrap(`<div class="mb-2.5 flex items-baseline justify-between text-[13px]"><span class="${ok ? 'text-muted' : 'font-extrabold text-warn'}">${hint}</span><span class="text-[15px] font-extrabold">${fmt(st.per * qty)}</span></div>
      <div class="flex gap-2.5 md:ml-auto md:max-w-md">
        <button data-act="add" ${ok ? '' : 'disabled'} class="pill-btn">${I.cartPlus}<span class="h-5.5 w-px bg-current opacity-40"></span><span class="flex-1 text-left">Keranjang</span>${I.next}</button>
        <button data-act="buy" ${ok ? '' : 'disabled'} class="pill-btn">${I.bag}<span class="h-5.5 w-px bg-current opacity-40"></span><span class="flex-1 text-left">Beli</span>${I.next}</button>
      </div>`);
  } else if (sc === 'cart') {
    const t = totals();
    html = wrap(`<div class="flex items-center gap-3">${sum(t.boxes.toLocaleString('id-ID') + ' box · subtotal', fmt(t.sub))}${nextBtn(t.lines.length > 0, 'Lanjut', 'Keranjang kosong', 'go', 'address')}</div>`);
  } else if (sc === 'address') {
    const t = totals(), m = missingFields();
    const hint = t.pickup ? 'Total (pick up, tanpa ongkir)' : t.chosen ? 'Total + ongkir ' + t.chosen.label : 'Subtotal (belum ongkir)';
    html = wrap(`<div class="flex items-center gap-3">${sum(hint, fmt(t.grand))}${nextBtn(m === 0, 'Lanjut Bayar', `Lengkapi ${m} data`, 'go', 'payment')}</div>`);
  } else if (sc === 'payment') {
    const t = totals();
    html = wrap(`<div class="flex items-center gap-3">${sum(t.pickup ? 'Total bayar (pick up)' : 'Total bayar (termasuk ongkir)', fmt(t.grand))}${S.busy ? '<button disabled class="btn-primary shrink-0">Memproses…</button>' : nextBtn(true, 'Bayar Sekarang', '', 'checkout')}</div>`);
  } else if (sc === 'done') {
    html = wrap(`<div class="flex gap-2.5"><a href="https://wa.me/${STORE.whatsapp}" target="_blank" rel="noopener" class="flex h-13 flex-1 items-center justify-center rounded-2xl border-[1.5px] border-line-strong bg-white text-sm font-extrabold">Chat Admin</a>
      <button data-act="reset" class="btn-primary flex-1">Pesan Lagi</button></div>`);
  }
  $('#bar').innerHTML = html;
  $('#app').style.paddingBottom = html ? (sc === 'menu' ? '170px' : '120px') : '24px';
}

// ---------- SHEET ----------
function renderSheet() {
  const sh = S.sheet;
  if (!sh) { $('#sheet').innerHTML = ''; return; }
  const other = sh.kind === 'lunch' ? 'snack' : 'lunch';
  $('#sheet').innerHTML = `<div data-act="sheet-close" class="fixed inset-0 z-40 flex items-end bg-ink/45 md:items-center md:justify-center">
    <div role="dialog" aria-modal="true" aria-label="Berhasil masuk keranjang" data-stop class="flex w-full flex-col gap-2.5 rounded-t-3xl bg-white p-5 pb-6 md:w-[440px] md:rounded-3xl" style="padding-bottom:max(24px,env(safe-area-inset-bottom))">
      <div class="flex items-center gap-3"><span class="grid size-11 shrink-0 place-items-center rounded-full bg-ok-soft text-ok">${svg('<path d="M5 12l5 5 9-10"/>', 22, 2.8)}</span>
        <div class="flex flex-col"><span class="text-base font-extrabold">${sh.kind === 'lunch' ? 'Lunch box' : 'Snack box'} masuk keranjang</span><span class="text-[13px] text-muted">${sh.text}</span></div></div>
      <span class="mt-1 text-sm font-bold">Mau tambah apa lagi?</span>
      <button data-act="tab-go" data-id="${other}" class="btn-primary">Tambah ${other === 'lunch' ? 'Lunch Box' : 'Snack Box'}</button>
      <button data-act="tab-go" data-id="${sh.kind}" class="h-13 rounded-2xl border-[1.5px] border-line-strong text-[15px] font-extrabold">Buat ${sh.kind === 'lunch' ? 'Lunch Box' : 'Snack Box'} lain</button>
      <button data-act="go" data-to="cart" class="h-11 text-sm font-bold text-brand">Sudah cukup, lihat keranjang</button>
    </div></div>`;
}

// ---------- RENDER ----------
const VIEWS = { home: viewHome, menu: viewMenu, cart: viewCart, address: viewAddress, payment: viewPayment, done: viewDone };
function render() {
  renderHeader();
  $('#app').innerHTML = VIEWS[S.screen]();
  renderBar();
  renderSheet();
  saveDraft();
}
function go(screen, extra = {}) {
  Object.assign(S, extra, { screen, sheet: null });
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

// ---------- AKSI ----------
function addToCart() {
  if (S.tab === 'snack') {
    const s = S.snack, st = snackState(); if (st.remaining) return false;
    S.cart.snacks.push({ boxId: s.boxId, size: st.cap, items: st.items.slice(), qty: s.qty });
    S.sheet = { kind: 'snack', text: `${s.qty} box isi ${st.cap} · ${st.B.label} · ${fmt(st.per * s.qty)}` };
    Object.assign(s, { drink: null, fill: [] });
  } else {
    const l = S.lunch, st = lunchState(); if (!st.B || st.remaining) return false;
    S.cart.lunches.push({ boxId: l.boxId, sel: structuredClone(l.sel), nasi: l.nasi, add: l.add.slice(), qty: l.qty });
    S.sheet = { kind: 'lunch', text: `${l.qty} box ${st.B.label} · ${fmt(st.per * l.qty)}` };
    Object.assign(l, { sel: {}, nasi: 0, add: [] });
  }
  return true;
}
async function checkout() {
  if (S.busy) return;
  const t = totals();
  S.busy = true; renderBar();
  try {
    // Payload dikirim ke backend Go; backend menghitung ulang harga dari database.
    const order = await createOrder({
      mode: S.mode,
      items: { snacks: S.cart.snacks, lunches: S.cart.lunches },
      customer: { name: S.form.nama, whatsapp: S.form.wa },
      schedule: { date: S.form.tgl, time: S.form.jam },
      shipping: t.pickup ? null : { address: S.form.alamat, note: S.form.patokan, courier: S.form.courier }
    });
    await createPayment(order.orderNo, S.pay);
    S.lastOrder = { orderNo: order.orderNo, pickup: t.pickup, when: whenText(), place: t.pickup ? STORE.name + ' · ' + STORE.area : esc(S.form.alamat), grand: t.grand };
    S.cart = { snacks: [], lunches: [] };
    S.busy = false;
    go('done');
  } catch (e) {
    S.busy = false; renderBar();
    alert('Pembayaran gagal diproses. Coba lagi atau hubungi admin.');
  }
}
function cartLine(key) { return key[0] === 's' ? [S.cart.snacks, +key.slice(1)] : [S.cart.lunches, +key.slice(1)]; }

const ACTIONS = {
  home: () => go('home'),
  back: () => go({ menu: 'home', cart: 'menu', address: 'cart', payment: 'address' }[S.screen] || 'home'),
  go: (d) => go(d.to),
  mode: (d) => { S.mode = d.id; if (d.id === 'pickup') S.form.courier = null; go('menu', { tab: 'snack' }); },
  tab: (d) => { S.tab = d.id; render(); },
  'tab-go': (d) => go('menu', { tab: d.id }),
  's-box': (d) => { const b = sBox(d.id), s = S.snack; s.boxId = b.id; s.fill = s.fill.slice(0, b.cap - 1); if (s.drink && b.drinkIds && !b.drinkIds.includes(s.drink)) s.drink = null; render(); },
  's-cat': (d) => { S.snack.cat = d.id; if (d.id !== 'all') S.snack.q = ''; render(); },
  's-sort': () => { S.snack.sort = (S.snack.sort + 1) % 3; $('#items-area').innerHTML = snackItemsHtml(); },
  's-add': (d) => { const s = S.snack, it = sItem(d.id), st = snackState(); if (it.cat === 'minuman') s.drink = d.id; else if (s.fill.length < st.snackCap) s.fill.push(d.id); render(); },
  's-undrink': () => { S.snack.drink = null; render(); },
  's-unfill': (d) => { S.snack.fill.splice(+d.i, 1); render(); },
  'l-box': (d) => { Object.assign(S.lunch, { boxId: d.id, sel: {}, nasi: 0, add: [] }); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  'l-clear': () => { Object.assign(S.lunch, { boxId: null, sel: {}, nasi: 0, add: [] }); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  'l-opt': (d) => {
    const l = S.lunch, g = lBox(l.boxId).choices.find((x) => x.key === d.g), o = g.options[+d.i], cur = l.sel[g.key] || [];
    l.sel[g.key] = cur.includes(o) ? cur.filter((x) => x !== o) : g.pick === 1 ? [o] : cur.length < g.pick ? cur.concat(o) : cur;
    render();
  },
  'l-nasi': (d) => { S.lunch.nasi = +d.i; render(); },
  'l-add': (d) => { const a = S.lunch.add, k = +d.i; S.lunch.add = a.includes(k) ? a.filter((x) => x !== k) : a.concat(k); render(); },
  qty: (d) => { const o = S.tab === 'snack' ? S.snack : S.lunch; o.qty = clampQty(o.qty + +d.d); render(); },
  add: () => { if (addToCart()) render(); },
  buy: () => { if (addToCart()) go('cart'); },
  'c-qty': (d) => { const [arr, i] = cartLine(d.k); arr[i].qty = clampQty(arr[i].qty + +d.d); render(); },
  'c-del': (d) => { const [arr, i] = cartLine(d.k); arr.splice(i, 1); render(); },
  courier: (d) => { S.form.courier = d.id; $('#courier-box').innerHTML = courierHtml(); renderBar(); saveDraft(); },
  gps: () => {
    // Produksi: ambil koordinat (navigator.geolocation), kirim ke backend untuk alamat & ongkir akurat.
    if (!navigator.geolocation) return alert('Perangkat tidak mendukung lokasi.');
    navigator.geolocation.getCurrentPosition(() => alert('Lokasi didapat. Di versi final, alamat terisi otomatis dari titik lokasi.'), () => alert('Izin lokasi ditolak. Isi alamat secara manual.'));
  },
  pay: (d) => { S.pay = d.id; render(); },
  checkout: () => checkout(),
  reset: () => { S.lastOrder = null; Object.assign(S.form, { tgl: '', jam: '', courier: null }); go('home'); },
  'sheet-close': () => { S.sheet = null; renderSheet(); }
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.dataset.act === 'sheet-close' && e.target.closest('[data-stop]')) return;
  if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
  const fn = ACTIONS[el.dataset.act];
  if (fn && !el.disabled) fn(el.dataset);
});

let addrTimer;
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.field) {
    S.form[t.dataset.field] = t.value;
    if (t.dataset.field === 'alamat') {
      clearTimeout(addrTimer);
      // Produksi: panggil quoteShipping() → backend Go (debounce 400 ms)
      addrTimer = setTimeout(() => { const box = $('#courier-box'); if (box) box.innerHTML = courierHtml(); renderBar(); }, 400);
    }
    renderBar(); saveDraft();
  } else if ('q' in t.dataset) {
    S.snack.q = t.value;
    $('#items-area').innerHTML = snackItemsHtml();
  }
});
document.addEventListener('change', (e) => {
  if ('qty' in e.target.dataset) { const o = S.tab === 'snack' ? S.snack : S.lunch; o.qty = clampQty(String(e.target.value).replace(/\D/g, '')); render(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.sheet) { S.sheet = null; renderSheet(); } });

// ---------- MULAI ----------
(async function init() {
  try {
    MENU = await getMenu();
    loadDraft();
    render();
  } catch (e) {
    $('#app').innerHTML = `<p class="py-20 text-center text-sm text-muted">Menu gagal dimuat. Periksa koneksi lalu muat ulang halaman.</p>`;
  }
})();
