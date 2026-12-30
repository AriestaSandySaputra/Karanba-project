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
  async function compress(file) {
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') throw new Error('Gunakan gambar JPG, PNG, atau WebP.');
    if (file.size > 20 * 1048576) throw new Error('Ukuran file lebih dari 20 MB.');
    const bmp = await createImageBitmap(file);
    const ratio = 16 / 9;
    let sw = bmp.width, sh = Math.round(sw / ratio);
    if (sh > bmp.height) { sh = bmp.height; sw = Math.round(sh * ratio); }
    const cw = Math.min(800, sw), ch = Math.round(cw / ratio);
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

  /* ---------- navigasi ---------- */
  const PAGES = [['dashboard', 'Ringkasan'], ['menu', 'Menu'], ['pelanggan', 'Pelanggan'], ['pesanan', 'Pesanan'], ['pengaturan', 'Pengaturan']];
  const route = () => { const r = location.hash.replace(/^#\/?/, ''); return PAGES.some((p) => p[0] === r) ? r : 'dashboard'; };

  function drawNav() {
    const r = route();
    $('nav').replaceChildren(...PAGES.map(([k, l]) => h('a', {
      href: '#/' + k, 'aria-current': k === r ? 'page' : false,
      class: 'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white/75 transition hover:bg-white/10 hover:text-white aria-[current=page]:bg-karanba-cream aria-[current=page]:text-karanba-wine'
    }, l)));
    $('nav-mobile').replaceChildren(...PAGES.map(([k, l]) => h('a', {
      href: '#/' + k, 'aria-current': k === r ? 'page' : false,
      class: 'shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold text-stone-600 aria-[current=page]:bg-karanba-wine aria-[current=page]:text-white'
    }, l)));
    $('title').textContent = PAGES.find((p) => p[0] === r)[1];
    document.title = $('title').textContent + ' · Karanba Admin';
  }

  async function render() {
    drawNav();
    const view = $('view');
    view.replaceChildren(h('p', 'text-stone-500', 'Memuat...'));
    try {
      const node = await { dashboard: pageDashboard, menu: pageMenu, pelanggan: pageCustomers, pesanan: pageOrders, pengaturan: pageSettings }[route()]();
      view.replaceChildren(node);
    } catch (e) {
      view.replaceChildren(h('p', 'rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800', e.message));
    }
  }

  /* ---------- Ringkasan ---------- */
  const orderTable = (orders) => orders.length
    ? h('div', 'overflow-x-auto', h('table', 'w-full text-left text-sm',
      h('thead', 'text-xs uppercase tracking-wide text-stone-500', h('tr', '', ['Waktu', 'Nama', 'Pesanan', 'Total'].map((t) => h('th', 'px-3 py-2 font-bold', t)))),
      h('tbody', 'divide-y divide-karanba-sand/50', orders.map((o) => h('tr', '',
        h('td', 'whitespace-nowrap px-3 py-2.5 text-stone-500', when(o.createdAt)),
        h('td', 'px-3 py-2.5 font-semibold', o.name, o.phone ? h('span', 'block text-xs font-normal text-stone-500', o.phone) : null),
        h('td', 'px-3 py-2.5 text-stone-700', o.items.map((l) => l.name + ' ×' + l.qty).join(', '), o.note ? h('span', 'block text-xs text-stone-500', 'Catatan: ' + o.note) : null),
        h('td', 'whitespace-nowrap px-3 py-2.5 font-bold text-karanba-wine', rupiah(o.total)))))))
    : h('p', 'text-sm text-stone-500', 'Belum ada pesanan.');

  async function pageDashboard() {
    const d = await api('GET', '/api/admin/dashboard');
    const kpi = (label, value, tone) => h('div', C.card, h('p', 'text-3xl font-bold ' + tone, String(value)), h('p', 'text-sm font-semibold text-stone-600', label));
    return h('div', '',
      h('section', 'grid grid-cols-2 gap-4 lg:grid-cols-4',
        kpi('Total menu', d.stats.total, ''), kpi('Tampil di website', d.stats.aktif, 'text-emerald-700'),
        kpi('Stok habis', d.stats.habis, 'text-amber-700'), kpi('Tanpa foto', d.stats.noPhoto, 'text-stone-600')),
      h('section', C.card + ' mt-6', h('h2', 'font-bold text-karanba-wine', 'Perlu perhatian'),
        d.attention.length
          ? h('ul', 'mt-3 divide-y divide-karanba-sand/50', d.attention.map((a) => h('li', 'flex items-center justify-between gap-3 py-2.5 text-sm',
            h('button', { class: 'truncate font-semibold hover:text-karanba-wine', on: { click: guard(() => openDrawer(a.id)) } }, a.name),
            h('span', 'shrink-0 text-xs font-bold text-amber-800', a.why))))
          : h('p', 'mt-3 text-sm font-semibold text-emerald-700', 'Semua menu sudah lengkap.')),
      h('section', C.card + ' mt-6', h('h2', 'mb-3 font-bold text-karanba-wine', 'Pesanan terbaru'), orderTable(d.orders)));
  }

  /* ---------- Menu ---------- */
  const filters = { q: '', cat: '0', status: '' };
  const STATUS = { aktif: 'Tampil', habis: 'Habis', sembunyi: 'Disembunyikan' };

  function itemCard(it, reload) {
    const setStatus = (s) => guard(async () => { await api('PATCH', '/api/admin/menu/' + it.id + '/status', { status: s }); reload(); });
    const photo = it.photoPath
      ? h('img', { src: '/Foto/' + it.photoPath, alt: '', width: 640, height: 360, loading: 'lazy', class: 'h-full w-full object-cover' + (it.status === 'habis' ? ' grayscale' : '') })
      : h('span', 'flex h-full items-center justify-center text-sm font-semibold text-karanba-wine/70', 'Belum ada foto');
    return h('li', 'overflow-hidden rounded-3xl border border-karanba-sand/60 bg-white shadow-soft' + (it.status === 'sembunyi' ? ' opacity-70' : ''),
      h('div', 'relative aspect-[16/9] bg-karanba-sand', photo,
        h('span', 'absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-karanba-wine', STATUS[it.status])),
      h('div', 'p-4',
        h('p', 'text-[11px] font-bold uppercase tracking-wide text-karanba-taupe', it.categoryTitle),
        h('h3', 'truncate text-lg font-bold', it.name),
        h('p', 'mt-1 text-sm text-stone-600', it.price > 0 ? [h('span', 'font-bold text-karanba-wine', rupiah(it.price)), ' ' + it.unit] : h('span', 'font-semibold text-amber-800', 'Harga belum diisi'), ' · ' + (it.contents || []).length + ' isi'),
        h('div', 'mt-3 flex flex-wrap items-center gap-1 border-t border-karanba-sand/50 pt-3',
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
          }, 'Hapus'))));
  }

  async function pageMenu() {
    const grid = h('div', '');
    let cats = [];
    const load = guard(async () => {
      const qs = new URLSearchParams({ q: filters.q, cat: filters.cat, status: filters.status });
      const d = await api('GET', '/api/admin/menu?' + qs);
      cats = d.categories;
      grid.replaceChildren(d.items.length
        ? h('ul', 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3', d.items.map((it) => itemCard(it, load)))
        : h('p', C.card + ' py-10 text-center text-sm text-stone-600', 'Tidak ada menu yang cocok.'));
    });
    window.reloadMenu = load; // dipanggil setelah laci edit disimpan
    let timer;
    const search = h('input', { type: 'search', value: filters.q, placeholder: 'Cari nama menu...', 'aria-label': 'Cari menu', class: C.input + ' w-full sm:w-auto sm:min-w-0 sm:flex-1' });
    search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { filters.q = search.value; load(); }, 250); });
    const catSel = h('select', { 'aria-label': 'Kategori', class: C.input + ' !w-auto' }, h('option', { value: '0' }, 'Semua kategori'));
    const stSel = h('select', { 'aria-label': 'Status', class: C.input + ' !w-auto' },
      h('option', { value: '' }, 'Semua status'), Object.entries(STATUS).map(([k, v]) => h('option', { value: k }, v)));
    stSel.value = filters.status;
    catSel.addEventListener('change', () => { filters.cat = catSel.value; load(); });
    stSel.addEventListener('change', () => { filters.status = stSel.value; load(); });
    await load();
    cats.forEach((c) => catSel.append(h('option', { value: String(c.id) }, c.title)));
    catSel.value = filters.cat;
    return h('div', '',
      h('div', 'mb-5 flex flex-wrap items-center gap-2', search, catSel, stSel,
        h('button', { class: C.btn + ' ml-auto', on: { click: guard(() => openDrawer(0)) } }, '+ Tambah menu')),
      grid);
  }

  /* ---------- laci tambah/edit menu ---------- */
  async function openDrawer(id) {
    const list = await api('GET', '/api/admin/menu');
    const cats = list.categories;
    const it = id ? await api('GET', '/api/admin/menu/' + id) : { categoryId: cats[0] ? cats[0].id : 0, name: '', contents: [], note: '', price: 0, unit: '/box', priceFrom: false, status: 'aktif', photoPath: '' };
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
        if (route() === 'menu' && window.reloadMenu) window.reloadMenu(); else render();
      } catch (e) {
        Object.entries(e.fields || {}).forEach(([k, v]) => { if (errs[k]) errs[k].textContent = v; });
        toast(e.message, true);
      }
      save.disabled = false;
    });

    $('drawer').replaceChildren(h('div', 'flex h-full flex-col',
      h('div', 'flex items-center justify-between border-b border-karanba-sand/60 bg-white px-5 py-4',
        h('h2', 'display-font text-xl font-bold text-karanba-wine', id ? 'Edit menu' : 'Tambah menu'),
        h('button', { class: C.ghost, 'aria-label': 'Tutup', on: { click: () => $('drawer').close() } }, 'Tutup')),
      h('div', 'flex-1 space-y-4 overflow-y-auto p-5',
        h('div', 'rounded-3xl border border-karanba-sand/60 bg-white p-4 shadow-soft', h('p', 'mb-2 text-sm font-bold', 'Foto menu'),
          h('div', 'aspect-[16/9] overflow-hidden rounded-xl bg-karanba-sand', preview), file, info, (errs.photo = h('p', 'mt-1 text-xs font-semibold text-red-700'))),
        f('name', 'Nama menu', name), f('category', 'Kategori', cat),
        h('div', 'grid grid-cols-2 gap-3', f('price', 'Harga (Rp)', price), f('unit', 'Satuan', unit)),
        h('label', 'flex items-center gap-2 text-sm font-semibold', from, 'Tampilkan "Mulai dari"'),
        f('contents', 'Isi menu (satu per baris)', contents), f('note', 'Catatan (opsional)', note),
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
    return h('section', C.card, orderTable(await api('GET', '/api/admin/orders')));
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
  async function init() {
    try {
      const me = await api('GET', '/api/admin/me');
      csrf = me.csrf;
      $('who').textContent = me.email;
      $('who').classList.remove('hidden');
    } catch (e) { return; }
    $('logout').addEventListener('click', guard(async () => { await api('POST', '/api/admin/logout'); window.location.assign('/admin/login'); }));
    window.addEventListener('hashchange', render);
    render();
  }
  init();
})();
