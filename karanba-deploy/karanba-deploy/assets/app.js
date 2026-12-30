'use strict';

(() => {
  /* ========= DATA MENU (edit di sini) =========
     img   : nama file di folder ./Foto/ (huruf besar/kecil harus persis sama dengan nama file)
     isi   : daftar isi menu
     note  : catatan (opsional)
     harga : angka tanpa titik, misal 25000 (opsional)
     satuan: default '/box' (opsional)
     mulaiDari: true jika harga berawalan "Mulai dari" (opsional) */
  const IMG_DIR = './Foto/';
  const WA_NUMBER = '6289613042484';
  const CUSTOM = 'Bisa di-custom sesuai kebutuhan';

  const MENU = {
    'snack-box': {
      title: 'Snack Box',
      desc: 'Cocok untuk meeting, seminar, dan berbagai acara.',
      items: [
        { name: 'Snack Box A',       img: 'snackbox1.JPG', isi: ['Risoles ragout', 'Lemper ayam', 'Brownies kukus', 'Air mineral'],        note: CUSTOM, harga: 25000 },
        { name: 'Snack Box B',       img: 'snackbox2.jpg', isi: ['Pastel goreng', 'Kue lapis', 'Puding cokelat', 'Air mineral'],            note: CUSTOM, harga: 30000 },
        { name: 'Snack Box C',       img: 'snackbox3.jpg', isi: ['Sosis solo', 'Dadar gulung', 'Bolu pandan', 'Teh kotak'],                 note: CUSTOM, harga: 20000 },
        { name: 'Snack Box Premium', img: 'snackbox4.jpg', isi: ['Croissant isi ayam', 'Cheese roll', 'Muffin cokelat', 'Jus kemasan'],     note: CUSTOM, harga: 40000 },
        { name: 'Snack Box Manis',   img: 'snackbox5.jpg', isi: ['Brownies', 'Donat mini', 'Cookies', 'Puding'],                            note: CUSTOM, harga: 35000 },
        { name: 'Snack Box Gurih',   img: 'snackbox6.jpg', isi: ['Risoles', 'Pastel', 'Lumpia', 'Sosis solo'],                              note: CUSTOM, harga: 45000 }
      ]
    },
    'lunch-box': {
      title: 'Lunch Box',
      desc: 'Hidangan lengkap dan praktis untuk makan siang bersama.',
      items: [
        { name: 'Nasi Ayam Goreng', img: 'Launch_box1.jpg', isi: ['Nasi putih', 'Ayam goreng', 'Tumis sayur', 'Sambal', 'Buah'],             note: CUSTOM, harga: 50000 },
        { name: 'Nasi Ayam Bakar',  img: 'Launch_box2.jpg', isi: ['Nasi putih', 'Ayam bakar', 'Lalapan', 'Sambal', 'Buah'],                  note: CUSTOM, harga: 55000 },
        { name: 'Nasi Kuning Box',  img: 'Launch_box3.jpg', isi: ['Nasi kuning', 'Ayam suwir', 'Telur balado', 'Perkedel', 'Kering tempe'],   note: CUSTOM, harga: 60000 },
        { name: 'Nasi Rendang',     img: 'Launch_box4.jpg', isi: ['Nasi putih', 'Rendang sapi', 'Daun singkong', 'Sambal'],                  note: CUSTOM, harga: 65000 },
        { name: 'Nasi Ikan Dori',   img: 'Launch_box5.jpg', isi: ['Nasi putih', 'Dori goreng tepung', 'Sayur', 'Sambal matah'],              note: CUSTOM, harga: 70000 },
        { name: 'Nasi Katsu',       img: 'Launch_box6.jpg', isi: ['Nasi putih', 'Chicken katsu', 'Salad', 'Saus katsu'],                     note: CUSTOM, harga: 60000 }
      ]
    },
    'hampers': {
      title: 'Hampers',
      desc: 'Bingkisan penuh perhatian untuk orang-orang tersayang.',
      items: [
        { name: 'Hampers Mini',        img: 'hampers1.jpg', isi: ['Cookies 1 toples', 'Teh celup', 'Kartu ucapan'],                  note: CUSTOM, harga: 70000 },
        { name: 'Hampers Cokelat',     img: 'hampers2.jpg', isi: ['Brownies', 'Cokelat batang', 'Susu kotak', 'Kartu ucapan'],       note: CUSTOM, harga: 80000 },
        { name: 'Hampers Hari Raya',   img: 'hampers3.jpg', isi: ['Kue kering 3 toples', 'Sirup', 'Kartu ucapan'],                   note: CUSTOM, harga: 71000 },
        { name: 'Hampers Ulang Tahun', img: 'hampers4.jpg', isi: ['Cupcake', 'Cookies', 'Balon', 'Kartu ucapan'],                    note: CUSTOM, harga: 81000 },
        { name: 'Hampers Corporate',   img: 'hampers5.jpg', isi: ['Snack premium', 'Kopi sachet', 'Tote bag', 'Kartu nama'],         note: CUSTOM, harga: 75000 },
        { name: 'Hampers Teman Kopi',  img: 'hampers6.jpg', isi: ['Kopi', 'Cookies', 'Granola', 'Gula aren'],                        note: CUSTOM, harga: 85000 }
      ]
    }
  };

  /* ========= UTIL ========= */
  const $ = (id) => document.getElementById(id);
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key); // hindari kunci seperti "constructor"
  const rupiah = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(n);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ========= PANEL ISI MENU ========= */
  const detail = $('menu-detail');
  const grid = $('detail-grid');
  const tpl = $('tile-tpl');

  function waLink(cat, item) {
    const lines = [
      `Halo Karanba, saya tertarik dengan *${item.name}* (${cat.title}).`,
      '',
      'Isi menu:',
      ...item.isi.map((t) => `- ${t}`)
    ];
    if (item.note) lines.push('', `Catatan: ${item.note}`);
    if (item.harga) lines.push('', 'Harga: ' + rupiah(item.harga) + (item.satuan || '/box'));

    // Link foto hanya disertakan jika halaman dibuka lewat http(s) (sudah online)
    if (location.protocol.startsWith('http')) {
      lines.push('', 'Foto: ' + new URL(IMG_DIR + item.img, location.href).href);
    }
    lines.push('', 'Mohon info harga dan ketersediaannya ya.');
    return 'https://api.whatsapp.com/send?phone=' + WA_NUMBER + '&text=' + encodeURIComponent(lines.join('\n'));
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
      img.src = IMG_DIR + item.img;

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
