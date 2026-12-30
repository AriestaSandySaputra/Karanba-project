'use strict';

(() => {
  /* ========= DATA (dikelola lewat /admin, tersimpan di assets/data.js) ========= */
  const IMG_DIR = './Foto/';
  const WA_NUMBER = '6289613042484';
  const DATA = window.KARANBA_DATA || { menu: {}, customers: [], settings: {} };
  const DEFAULT_WA = [
    'Halo Karanba, saya tertarik dengan *{nama}* ({kategori}).',
    '',
    'Isi menu:',
    '{isi}',
    '',
    'Catatan: {catatan}',
    '',
    'Harga: {harga}',
    '',
    'Foto: {foto}',
    '',
    'Mohon info harga dan ketersediaannya ya.'
  ].join('\n');

  // Menu yang disembunyikan admin tidak ditampilkan
  const MENU = {};
  Object.keys(DATA.menu || {}).forEach((k) => {
    const c = DATA.menu[k];
    MENU[k] = { title: c.title, desc: c.desc, items: (c.items || []).filter((i) => !i.hidden) };
  });

  /* ========= UTIL ========= */
  const $ = (id) => document.getElementById(id);
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key); // hindari kunci seperti "constructor"
  const rupiah = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(n);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ========= PANEL ISI MENU ========= */
  const detail = $('menu-detail');
  const grid = $('detail-grid');
  const tpl = $('tile-tpl');

  // Baris yang placeholder-nya kosong dibuang otomatis
  function fillTemplate(tpl, v) {
    return tpl.split('\n').map((line) => {
      let empty = false;
      const out = line.replace(/\{(\w+)\}/g, (m, k) => {
        if (!has(v, k)) return m;
        if (!v[k]) empty = true;
        return v[k];
      });
      return empty ? null : out;
    }).filter((l) => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function waLink(cat, item) {
    const online = location.protocol.startsWith('http');
    const text = fillTemplate((DATA.settings && DATA.settings.waTemplate) || DEFAULT_WA, {
      nama: item.name,
      kategori: cat.title,
      isi: item.isi.map((t) => '- ' + t).join('\n'),
      catatan: item.note || '',
      harga: item.harga ? rupiah(item.harga) + (item.satuan || '/box') : '',
      foto: online && item.img ? new URL(IMG_DIR + item.img, location.href).href : ''
    });
    return 'https://api.whatsapp.com/send?phone=' + WA_NUMBER + '&text=' + encodeURIComponent(text);
  }

  function show(key, scroll = true) {
    if (!has(MENU, key)) return;
    const cat = MENU[key];

    $('detail-title').textContent = cat.title;
    $('detail-desc').textContent = cat.desc;

    const frag = document.createDocumentFragment();
    cat.items.forEach((item) => {
      const node = tpl.content.cloneNode(true);

      node.querySelector('[data-ph]').textContent = item.name;
      node.querySelector('[data-name]').textContent = item.name;

      const link = node.querySelector('[data-wa]');
      link.href = waLink(cat, item);
      link.title = 'Klik untuk pesan via WhatsApp';

      const img = node.querySelector('[data-img]');
      img.alt = item.name + ' — Karanba';
      img.addEventListener('error', () => img.remove()); // foto belum ada: tampil kotak dengan nama menu
      if (item.img) img.src = IMG_DIR + item.img; else img.remove();
      if (item.habis) {
        node.querySelector('[data-soldout]').classList.remove('hidden');
        img.classList.add('grayscale');
      }

      const list = node.querySelector('[data-items]');
      item.isi.forEach((t) => {
        const li = document.createElement('li');
        li.textContent = t;
        list.append(li);
      });

      const priceWrap = node.querySelector('[data-price-wrap]');
      if (item.harga) {
        node.querySelector('[data-price]').textContent = rupiah(item.harga);
        node.querySelector('[data-unit]').textContent = item.satuan || '/box';
        if (item.mulaiDari) node.querySelector('[data-from]').classList.remove('hidden');
      } else {
        priceWrap.remove();
      }

      const noteEl = node.querySelector('[data-note]');
      if (item.note) noteEl.querySelector('[data-note-text]').textContent = item.note;
      else noteEl.remove();

      frag.append(node);
    });
    grid.replaceChildren(frag);

    detail.classList.remove('hidden');
    if (scroll) detail.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  /* ========= HAMBURGER ========= */
  const toggle = $('menu-toggle');
  const menu = $('mobile-menu');
  const iconOpen = $('icon-open');
  const iconClose = $('icon-close');

  function setMenu(open) {
    menu.classList.toggle('hidden', !open);
    iconOpen.classList.toggle('hidden', open);
    iconClose.classList.toggle('hidden', !open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
  }

  toggle.addEventListener('click', () => setMenu(menu.classList.contains('hidden')));
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.classList.contains('hidden')) {
      setMenu(false);
      toggle.focus();
    }
  });
  window.matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  /* ========= NAVIGASI KATEGORI ========= */
  document.querySelectorAll('a[data-cat]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      show(a.dataset.cat);
      setMenu(false);
    })
  );

  // Saat dibuka: tampilkan Snack Box (tanpa scroll). URL #lunch-box atau #hampers membuka kategori itu.
  const hash = location.hash.slice(1);
  show(has(MENU, hash) ? hash : 'snack-box', false);

  /* ========= MARQUEE LOGO ========= */
  const logoTpl = $('logo-tpl');
  const customers = Array.isArray(DATA.customers) ? DATA.customers : [];
  const customerSection = $('customers');
  if (!customers.length && customerSection) customerSection.remove();
  document.querySelectorAll('[data-marquee]').forEach((track) => {
    const row = Number(track.dataset.row);
    customers.filter((c) => c.row === row && c.logo).forEach((c) => {
      const li = logoTpl.content.cloneNode(true);
      const img = li.querySelector('img');
      img.src = IMG_DIR + c.logo;
      img.alt = c.name;
      li.querySelector('span').textContent = c.name;
      track.append(li);
    });
  });

  const wraps = new Set();
  document.querySelectorAll('[data-marquee]').forEach((track) => {
    const wrap = track.parentElement;
    const originals = [...track.children];
    if (!originals.length) return;
    wraps.add(wrap);

    const addCopy = (li) => {
      const c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      c.querySelector('img')?.setAttribute('alt', '');
      track.append(c);
    };

    // 1) Ulang logo sampai satu set lebih lebar dari layar
    const target = Math.max(wrap.offsetWidth, window.screen.width || 0);
    let guard = 0;
    while (track.offsetWidth < target && guard++ < 30) originals.forEach(addCopy);

    // 2) Gandakan set itu sekali lagi agar putarannya mulus
    [...track.children].forEach(addCopy);
  });

  // Hentikan animasi saat marquee di luar layar (hemat CPU/baterai)
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        en.target.querySelectorAll('[data-marquee]').forEach((t) => t.classList.toggle('marquee-paused', !en.isIntersecting));
      });
    });
    wraps.forEach((w) => io.observe(w));
  }

  /* ========= BUBBLE WHATSAPP ========= */
  const bubble = $('wa-bubble');
  const closeBtn = $('wa-close');
  if (bubble && closeBtn) {
    let seen = false;
    try { seen = sessionStorage.getItem('waBubble') === '1'; } catch (e) { /* storage diblokir */ }

    const HIDE = ['invisible', 'opacity-0', 'translate-y-2'];
    const open = () => bubble.classList.remove(...HIDE);
    const shut = () => {
      bubble.classList.add(...HIDE);
      try { sessionStorage.setItem('waBubble', '1'); } catch (e) { /* abaikan */ }
    };

    if (!seen) {
      setTimeout(open, 4000);   // muncul setelah 4 detik
      setTimeout(shut, 16000);  // hilang sendiri setelah 12 detik tampil
    }
    closeBtn.addEventListener('click', shut);
  }

  /* ========= TAHUN FOOTER ========= */
  const year = $('year');
  if (year) year.textContent = new Date().getFullYear();
})();
