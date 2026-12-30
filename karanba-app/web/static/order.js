'use strict';

/* Halaman pilih menu → pesanan → WhatsApp. DOM dibuat dengan textContent (aman dari XSS). */
(() => {
  const $ = (id) => document.getElementById(id);
  const rupiah = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(n);
  const qty = new Map();            // id menu -> jumlah
  let data = { menu: {} };
  let tab = '';

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  const allItems = () => Object.values(data.menu).flatMap((c) => c.items);

  function setQty(id, n) {
    n = Math.max(0, Math.min(1000, n | 0));
    if (n) qty.set(id, n); else qty.delete(id);
    renderGrid();
    renderCart();
  }

  function renderTabs() {
    const box = $('tabs');
    box.replaceChildren();
    Object.entries(data.menu).forEach(([key, c]) => {
      const b = h('button', key === tab
        ? 'rounded-full border border-karanba-wine bg-karanba-wine px-4 py-2 text-sm font-bold text-white'
        : 'rounded-full border border-karanba-sand bg-white px-4 py-2 text-sm font-semibold text-stone-700 transition hover:bg-karanba-sand/40', c.title);
      b.type = 'button';
      b.addEventListener('click', () => { tab = key; renderTabs(); renderGrid(); });
      box.append(b);
    });
  }

  function renderGrid() {
    const grid = $('grid');
    grid.replaceChildren();
    const cat = data.menu[tab];
    if (!cat) return;
    cat.items.forEach((it) => {
      const n = qty.get(it.id) || 0;
      const li = h('li', 'overflow-hidden rounded-2xl bg-white shadow-soft');
      const pic = h('div', 'relative aspect-[16/9] bg-karanba-sand');
      if (it.img) {
        const img = h('img', 'h-full w-full object-cover' + (it.habis ? ' grayscale' : ''));
        img.src = '/Foto/' + it.img; img.alt = it.name; img.loading = 'lazy'; img.width = 640; img.height = 360;
        img.addEventListener('error', () => img.remove());
        pic.append(img);
      }
      if (it.habis) pic.append(h('span', 'absolute right-3 top-3 rounded-full bg-karanba-ink/85 px-3 py-1 text-xs font-bold uppercase text-white', 'Habis'));
      const body = h('div', 'p-4');
      body.append(h('h3', 'font-bold', it.name));
      const ul = h('ul', 'mt-1 list-disc space-y-0.5 pl-4 text-xs text-stone-600 marker:text-karanba-wine');
      it.isi.forEach((t) => ul.append(h('li', '', t)));
      body.append(ul);
      const row = h('div', 'mt-3 flex items-center justify-between gap-2');
      row.append(h('p', 'font-bold text-karanba-wine', it.harga ? rupiah(it.harga) + (it.satuan || '') : 'Tanya harga'));

      if (it.habis || !it.harga) {
        row.append(h('span', 'text-xs font-semibold text-stone-500', it.habis ? 'Stok habis' : 'Hubungi kami'));
      } else {
        const ctl = h('div', 'flex items-center gap-1');
        const minus = h('button', 'h-8 w-8 rounded-full border border-karanba-sand text-lg font-bold text-karanba-wine transition hover:bg-karanba-cream disabled:opacity-30', '−');
        minus.type = 'button'; minus.disabled = n === 0; minus.setAttribute('aria-label', 'Kurangi ' + it.name);
        minus.addEventListener('click', () => setQty(it.id, n - 1));
        const input = h('input', 'w-12 rounded-lg border border-karanba-sand py-1 text-center text-sm font-bold outline-none focus:border-karanba-wine');
        input.type = 'number'; input.min = '0'; input.max = '1000'; input.value = String(n); input.setAttribute('aria-label', 'Jumlah ' + it.name);
        input.addEventListener('change', () => setQty(it.id, parseInt(input.value, 10) || 0));
        const plus = h('button', 'h-8 w-8 rounded-full bg-karanba-wine text-lg font-bold text-white transition hover:bg-karanba-wineDark', '+');
        plus.type = 'button'; plus.setAttribute('aria-label', 'Tambah ' + it.name);
        plus.addEventListener('click', () => setQty(it.id, n + 1));
        ctl.append(minus, input, plus);
        row.append(ctl);
      }
      body.append(row);
      li.append(pic, body);
      grid.append(li);
    });
  }

  function renderCart() {
    const list = $('cart');
    list.replaceChildren();
    let total = 0;
    allItems().forEach((it) => {
      const n = qty.get(it.id);
      if (!n) return;
      total += n * it.harga;
      const li = h('li', 'flex items-start justify-between gap-2');
      li.append(h('span', '', it.name + ' ×' + n), h('span', 'shrink-0 font-semibold', rupiah(n * it.harga)));
      list.append(li);
    });
    $('cart-empty').classList.toggle('hidden', total > 0);
    $('total').textContent = rupiah(total);
    $('send').disabled = total === 0;
  }

  async function send() {
    ['e-name', 'e-phone', 'e-items'].forEach((id) => { $(id).textContent = ''; });
    const btn = $('send');
    btn.disabled = true;
    btn.textContent = 'Mengirim...';
    try {
      const res = await fetch('/api/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: $('f-name').value, phone: $('f-phone').value, note: $('f-note').value,
          items: [...qty].map(([id, q]) => ({ id, qty: q }))
        })
      });
      const j = await res.json();
      if (!res.ok) {
        const f = j.fields || {};
        $('e-name').textContent = f.name || '';
        $('e-phone').textContent = f.phone || '';
        $('e-items').textContent = f.items || f.note || j.error || 'Pesanan gagal dibuat.';
        return;
      }
      window.location.assign(j.waUrl); // buka WhatsApp dengan rincian pesanan
    } catch (e) {
      $('e-items').textContent = 'Tidak bisa terhubung ke server. Coba lagi.';
    } finally {
      btn.textContent = 'Pesan via WhatsApp';
      btn.disabled = qty.size === 0;
    }
  }

  async function init() {
    try {
      const res = await fetch('/api/public/menu');
      data = await res.json();
    } catch (e) {
      $('loading').textContent = 'Menu gagal dimuat. Muat ulang halaman.';
      return;
    }
    $('loading').remove();
    tab = Object.keys(data.menu)[0] || '';
    renderTabs(); renderGrid(); renderCart();
    $('send').addEventListener('click', send);
  }
  init();
})();
