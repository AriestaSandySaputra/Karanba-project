'use strict';

(() => {
  /* ================= UTIL ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const rupiah = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(n || 0);
  const fmtKB = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
  const uid = () => {
    const a = new Uint32Array(2);
    crypto.getRandomValues(a);
    return (a[0].toString(36) + a[1].toString(36)).slice(0, 8);
  };
  const slug = (s) => String(s || 'foto').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'foto';
  const safePath = (p) => (typeof p === 'string' && /^[\w.\-]+(\/[\w.\-]+)*$/.test(p) && !p.includes('..') ? p : null);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const timeAgo = (t) => {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return 'baru saja';
    if (s < 3600) return Math.floor(s / 60) + ' menit lalu';
    if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
    return new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  };

  /* Template HTML dengan auto-escape: nilai biasa selalu di-escape, hanya Raw yang lolos */
  class Raw { constructor(s) { this.s = s; } }
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const val = (v) => (Array.isArray(v) ? v.map(val).join('') : v instanceof Raw ? v.s : esc(v));
  const html = (strs, ...vals) => new Raw(strs.reduce((a, s, i) => a + s + (i < vals.length ? val(vals[i]) : ''), ''));
  const ic = (n, c = 'h-5 w-5') => new Raw(`<svg class="${esc(c)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#a-${esc(n)}"></use></svg>`);

  /* ================= STATE ================= */
  const KEY = 'karanba-admin-v1';
  const STATUS = ['aktif', 'habis', 'sembunyi'];
  const DEFAULT_WA = [
    'Halo Karanba, saya tertarik dengan *{nama}* ({kategori}).', '', 'Isi menu:', '{isi}', '', 'Catatan: {catatan}', '', 'Harga: {harga}', '', 'Foto: {foto}', '', 'Mohon info harga dan ketersediaannya ya.'
  ].join('\n');

  let S = null;                 // state utama
  const blobs = new Map();      // id foto -> Blob
  const urls = new Map();       // id foto -> object URL
  const ui = { q: '', cat: 'all', st: 'all', photoKind: 'all' };
  let idbOk = true;

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const str = (v, n) => String(v ?? '').slice(0, n);

  function seed() {
    const D = window.KARANBA_DATA || { menu: {}, customers: [], settings: {} };
    const st = { v: 1, cats: {}, items: [], customers: [], photos: {}, settings: { waTemplate: (D.settings && D.settings.waTemplate) || DEFAULT_WA, imgMax: 800, imgQuality: 0.8 }, log: [], pub: {} };
    Object.keys(D.menu || {}).forEach((k) => {
      const c = D.menu[k];
      st.cats[k] = { title: str(c.title, 40), desc: str(c.desc, 200) };
      (c.items || []).forEach((i) => st.items.push({
        id: uid(), cat: k, name: str(i.name, 60), isi: (i.isi || []).map((t) => str(t, 60)).slice(0, 20), note: str(i.note, 120),
        harga: Number(i.harga) > 0 ? Math.round(Number(i.harga)) : 0, satuan: str(i.satuan || '/box', 20), mulaiDari: !!i.mulaiDari,
        status: i.hidden ? 'sembunyi' : i.habis ? 'habis' : 'aktif', img: safePath(i.img) || '', photoId: '', updatedAt: Date.now()
      }));
    });
    (D.customers || []).forEach((c) => st.customers.push({ id: uid(), name: str(c.name, 60), row: c.row === 2 ? 2 : 1, logo: safePath(c.logo) || '', photoId: '' }));
    st.pub = signatures(st);
    return st;
  }

  /* Bersihkan data dari penyimpanan / file backup agar bentuknya selalu aman */
  function normalize(raw) {
    const base = seed();
    if (!raw || typeof raw !== 'object') return base;
    const st = { v: 1, cats: {}, items: [], customers: [], photos: {}, settings: {}, log: [], pub: {} };
    const idOk = (s) => typeof s === 'string' && /^[a-z0-9]{3,12}$/.test(s);
    if (raw.cats && typeof raw.cats === 'object') {
      Object.keys(raw.cats).slice(0, 10).forEach((k) => {
        if (/^[a-z0-9-]{1,30}$/.test(k) && raw.cats[k]) st.cats[k] = { title: str(raw.cats[k].title, 40), desc: str(raw.cats[k].desc, 200) };
      });
    }
    if (!Object.keys(st.cats).length) st.cats = base.cats;
    (Array.isArray(raw.items) ? raw.items : []).slice(0, 500).forEach((i) => {
      if (!i || !has(st.cats, i.cat)) return;
      st.items.push({
        id: idOk(i.id) ? i.id : uid(), cat: i.cat, name: str(i.name, 60), isi: (Array.isArray(i.isi) ? i.isi : []).map((t) => str(t, 60)).filter(Boolean).slice(0, 20),
        note: str(i.note, 120), harga: Number(i.harga) > 0 ? Math.round(Number(i.harga)) : 0, satuan: str(i.satuan || '/box', 20), mulaiDari: !!i.mulaiDari,
        status: STATUS.includes(i.status) ? i.status : 'aktif', img: safePath(i.img) || '', photoId: idOk(i.photoId) ? i.photoId : '', updatedAt: Number(i.updatedAt) || Date.now()
      });
    });
    (Array.isArray(raw.customers) ? raw.customers : []).slice(0, 100).forEach((c) => {
      if (c) st.customers.push({ id: idOk(c.id) ? c.id : uid(), name: str(c.name, 60), row: c.row === 2 ? 2 : 1, logo: safePath(c.logo) || '', photoId: idOk(c.photoId) ? c.photoId : '' });
    });
    if (raw.photos && typeof raw.photos === 'object') {
      Object.keys(raw.photos).forEach((id) => {
        const p = raw.photos[id];
        if (idOk(id) && p) st.photos[id] = { kind: p.kind === 'logo' ? 'logo' : 'menu', name: str(p.name, 40), w: Number(p.w) || 0, h: Number(p.h) || 0, bytes: Number(p.bytes) || 0, ext: ['webp', 'jpg', 'png'].includes(p.ext) ? p.ext : 'webp', created: Number(p.created) || Date.now(), orig: Number(p.orig) || 0 };
      });
    }
    const s = raw.settings || {};
    st.settings = { waTemplate: str(s.waTemplate, 1500) || DEFAULT_WA, imgMax: [640, 800, 1024, 1280].includes(s.imgMax) ? s.imgMax : 800, imgQuality: clamp(Number(s.imgQuality) || 0.8, 0.5, 0.95) };
    st.log = (Array.isArray(raw.log) ? raw.log : []).slice(0, 50).map((l) => ({ t: Number(l && l.t) || Date.now(), m: str(l && l.m, 140) }));
    st.pub = raw.pub && typeof raw.pub === 'object' ? raw.pub : {};
    return st;
  }

  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    S = raw ? normalize(raw) : seed();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Penyimpanan browser penuh atau diblokir. Unduh backup di Pengaturan.', 'err'); }
  }

  function log(m) { S.log.unshift({ t: Date.now(), m }); S.log = S.log.slice(0, 50); }

  /* ================= FOTO (IndexedDB) ================= */
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no idb'));
    const r = indexedDB.open('karanba-admin', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const idb = async (mode, fn) => {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction('photos', mode);
      const q = fn(t.objectStore('photos'));
      t.oncomplete = () => res(q && q.result);
      t.onerror = () => rej(t.error);
    });
  };

  async function loadPhotos() {
    for (const id of Object.keys(S.photos)) {
      try {
        const b = await idb('readonly', (s) => s.get(id));
        if (b) setBlob(id, b); else delete S.photos[id];
      } catch (e) { idbOk = false; break; }
    }
  }
  function setBlob(id, b) {
    blobs.set(id, b);
    if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
    urls.set(id, URL.createObjectURL(b));
  }
  async function dropPhoto(id) {
    if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
    urls.delete(id); blobs.delete(id); delete S.photos[id];
    S.items.forEach((i) => { if (i.photoId === id) i.photoId = ''; });
    S.customers.forEach((c) => { if (c.photoId === id) c.photoId = ''; });
    try { await idb('readwrite', (s) => s.delete(id)); } catch (e) { /* abaikan */ }
  }

  const photoUsage = (id) => {
    const it = S.items.find((i) => i.photoId === id);
    if (it) return { label: it.name, kind: 'menu' };
    const cu = S.customers.find((c) => c.photoId === id);
    if (cu) return { label: cu.name, kind: 'logo' };
    return null;
  };

  async function processImage(file, kind) {
    if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) throw new Error('File SVG tidak didukung. Gunakan JPG, PNG, atau WebP.');
    if (!file.type.startsWith('image/')) throw new Error(file.name + ' bukan gambar.');
    if (file.size > 20 * 1048576) throw new Error(file.name + ' lebih dari 20 MB.');
    let bmp;
    try { bmp = await createImageBitmap(file); } catch (e) { throw new Error(file.name + ' tidak bisa dibaca sebagai gambar.'); }
    let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height, cw, ch;
    if (kind === 'menu') {
      const r = 16 / 9;
      sh = Math.round(sw / r);
      if (sh > bmp.height) { sh = bmp.height; sw = Math.round(sh * r); }
      sx = Math.round((bmp.width - sw) / 2); sy = Math.round((bmp.height - sh) / 2);
      cw = Math.min(S.settings.imgMax, sw); ch = Math.round((cw * 9) / 16);
    } else {
      const k = Math.min(480 / bmp.width, 192 / bmp.height, 1);
      cw = Math.max(1, Math.round(bmp.width * k)); ch = Math.max(1, Math.round(bmp.height * k));
    }
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    cv.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, cw, ch);
    bmp.close && bmp.close();
    const toBlob = (t, q) => new Promise((r) => cv.toBlob(r, t, q));
    let out = await toBlob('image/webp', S.settings.imgQuality);
    if (!out || out.type !== 'image/webp') out = await toBlob(kind === 'logo' ? 'image/png' : 'image/jpeg', S.settings.imgQuality);
    if (!out) throw new Error('Gagal memproses ' + file.name);
    const ext = out.type === 'image/webp' ? 'webp' : out.type === 'image/png' ? 'png' : 'jpg';
    return { blob: out, ext, w: cw, h: ch };
  }

  async function addPhoto(file, kind) {
    const r = await processImage(file, kind);
    const id = uid();
    S.photos[id] = { kind, name: slug(file.name.replace(/\.[^.]+$/, '')), w: r.w, h: r.h, bytes: r.blob.size, ext: r.ext, created: Date.now(), orig: file.size };
    setBlob(id, r.blob);
    try { await idb('readwrite', (s) => s.put(r.blob, id)); } catch (e) {
      if (idbOk) toast('Foto tidak bisa disimpan permanen di browser ini (mode privat?). Segera publikasikan.', 'err');
      idbOk = false;
    }
    return id;
  }

  const photoPath = (id) => { const p = S.photos[id]; return p ? `${p.kind === 'logo' ? 'logo' : 'menu'}/${p.name}-${id}.${p.ext}` : ''; };
  const imgSrc = (it) => {
    if (it.photoId && urls.has(it.photoId)) return urls.get(it.photoId);
    const p = safePath(it.img);
    return p ? '../Foto/' + p : '';
  };
  const logoSrc = (c) => {
    if (c.photoId && urls.has(c.photoId)) return urls.get(c.photoId);
    const p = safePath(c.logo);
    return p ? '../Foto/' + p : '';
  };
  const hasPhoto = (it) => !!(it.photoId || it.img);

  /* ================= PUBLIKASI (data & diff) ================= */
  function buildData() {
    const menu = {};
    Object.keys(S.cats).forEach((k) => {
      menu[k] = {
        title: S.cats[k].title, desc: S.cats[k].desc,
        items: S.items.filter((i) => i.cat === k).map((i) => {
          const o = { name: i.name, img: i.photoId ? photoPath(i.photoId) : i.img, isi: i.isi };
          if (i.note) o.note = i.note;
          if (i.harga > 0) { o.harga = i.harga; o.satuan = i.satuan || '/box'; if (i.mulaiDari) o.mulaiDari = true; }
          if (i.status === 'habis') o.habis = true;
          if (i.status === 'sembunyi') o.hidden = true;
          return o;
        })
      };
    });
    const customers = S.customers.map((c) => ({ name: c.name, row: c.row, logo: c.photoId ? photoPath(c.photoId) : c.logo }));
    return { menu, customers, settings: { waTemplate: S.settings.waTemplate } };
  }
  const dataJs = () => '/* Dibuat oleh Dashboard Admin Karanba. Boleh diedit manual, tetapi sebaiknya lewat dashboard. */\nwindow.KARANBA_DATA = ' + JSON.stringify(buildData(), null, 2) + ';\n';

  function signatures(st) {
    const sig = {};
    const idx = {};
    st.items.forEach((i) => {
      idx[i.cat] = (idx[i.cat] || 0) + 1;
      sig['m:' + i.id] = JSON.stringify([i.cat, idx[i.cat], i.name, i.isi, i.note, i.harga, i.satuan, i.mulaiDari, i.status, i.photoId || i.img]);
    });
    st.customers.forEach((c, n) => { sig['c:' + c.id] = JSON.stringify([n, c.name, c.row, c.photoId || c.logo]); });
    sig.wa = JSON.stringify(st.settings.waTemplate);
    return sig;
  }
  function diff() {
    const now = signatures(S);
    const label = (k) => {
      const id = k.slice(2);
      const it = S.items.find((i) => i.id === id);
      if (it) return it.name;
      const cu = S.customers.find((c) => c.id === id);
      return cu ? cu.name : '';
    };
    const out = { added: [], changed: [], removed: [] };
    Object.keys(now).forEach((k) => {
      if (!has(S.pub, k)) out.added.push({ k, name: k === 'wa' ? 'Template pesan WhatsApp' : label(k), type: k[0] });
      else if (S.pub[k] !== now[k]) out.changed.push({ k, name: k === 'wa' ? 'Template pesan WhatsApp' : label(k), type: k[0] });
    });
    Object.keys(S.pub).forEach((k) => { if (!has(now, k)) out.removed.push({ k, name: k[0] === 'c' ? 'Pelanggan' : 'Menu', type: k[0] }); });
    out.total = out.added.length + out.changed.length + out.removed.length;
    return out;
  }

  /* ZIP tanpa kompresi (foto sudah WebP) */
  const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (u) => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function makeZip(files) {
    const enc = new TextEncoder();
    const parts = [], central = [];
    let off = 0, cdSize = 0;
    const d = new Date();
    const dt = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dd = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    files.forEach((f) => {
      const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dt, true); lh.setUint16(12, dd, true); lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true); lh.setUint16(26, nm.length, true);
      parts.push(lh.buffer, nm, f.data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dt, true); ch.setUint16(14, dd, true); ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
      central.push(ch.buffer, nm);
      cdSize += 46 + nm.length;
      off += 30 + nm.length + sz;
    });
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  async function exportZip() {
    const files = [{ name: 'assets/data.js', data: new TextEncoder().encode(dataJs()) }];
    const used = new Set();
    S.items.forEach((i) => i.photoId && used.add(i.photoId));
    S.customers.forEach((c) => c.photoId && used.add(c.photoId));
    for (const id of used) {
      const b = blobs.get(id);
      if (b && S.photos[id]) files.push({ name: 'Foto/' + photoPath(id), data: new Uint8Array(await b.arrayBuffer()) });
    }
    const stamp = new Date().toISOString().slice(0, 10);
    download(makeZip(files), `karanba-pembaruan-${stamp}.zip`);
    log(`Mengunduh paket pembaruan (${files.length} berkas)`);
    save();
    return files.length;
  }

  /* ================= UI KECIL ================= */
  function toast(msg, type) {
    const t = document.createElement('div');
    t.className = 'pointer-events-auto flex max-w-sm items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-soft ' + (type === 'err' ? 'bg-red-700 text-white' : 'bg-karanba-ink text-white');
    t.textContent = msg;
    $('#toasts').append(t);
    setTimeout(() => t.remove(), type === 'err' ? 6000 : 2800);
  }

  let confirmResolve = null;
  function ask(title, text, ok) {
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    $('#confirm-ok').textContent = ok || 'Ya, lanjutkan';
    $('#confirm').showModal();
    return new Promise((r) => { confirmResolve = r; });
  }
  const closeConfirm = (v) => { $('#confirm').close(); if (confirmResolve) confirmResolve(v); confirmResolve = null; };
  $('#confirm').addEventListener('close', () => { if (confirmResolve) { confirmResolve(false); confirmResolve = null; } });

  const btn = 'inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition';
  const btnPrimary = btn + ' bg-karanba-wine text-white hover:bg-karanba-wineDark';
  const btnSoft = btn + ' border border-karanba-sand bg-white text-karanba-wine hover:bg-karanba-cream';
  const iconBtn = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition hover:bg-karanba-cream hover:text-karanba-wine disabled:opacity-30 disabled:hover:bg-transparent';
  const inputCls = 'w-full rounded-xl border border-karanba-sand bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-karanba-wine focus:ring-2 focus:ring-karanba-wine/20';
  const card = 'rounded-3xl border border-karanba-sand/60 bg-white p-5 shadow-soft';

  const statusBadge = (s) => ({
    aktif: html`<span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">Tampil</span>`,
    habis: html`<span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">Habis</span>`,
    sembunyi: html`<span class="rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] font-bold text-stone-600">Disembunyikan</span>`
  }[s]);

  const header = (title, sub, actions) => html`
    <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h2 class="display-font text-2xl font-bold text-karanba-wine sm:text-3xl">${title}</h2><p class="mt-1 text-sm text-stone-600">${sub}</p></div>
      <div class="flex flex-wrap gap-2">${actions || ''}</div>
    </div>`;

  /* ================= VIEW: RINGKASAN ================= */
  function viewDashboard() {
    const items = S.items;
    const total = items.length;
    const aktif = items.filter((i) => i.status === 'aktif').length;
    const habis = items.filter((i) => i.status === 'habis').length;
    const noPhoto = items.filter((i) => !hasPhoto(i)).length;
    const lengkap = items.filter((i) => hasPhoto(i) && i.isi.length && i.harga > 0).length;
    const pct = total ? Math.round((lengkap / total) * 100) : 0;
    const h = new Date().getHours();
    const sapa = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
    const tgl = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const df = diff();

    const kpi = (icon, label, value, tone, link) => html`
      <a href="${link}" class="group rounded-3xl border border-karanba-sand/60 bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-xl">
        <span class="flex h-11 w-11 items-center justify-center rounded-2xl ${tone}">${ic(icon, 'h-5 w-5')}</span>
        <p class="mt-4 text-3xl font-bold">${value}</p>
        <p class="text-sm font-semibold text-stone-600">${label}</p>
      </a>`;

    const catPrices = Object.keys(S.cats).map((k) => {
      const priced = items.filter((i) => i.cat === k && i.harga > 0);
      const avg = priced.length ? Math.round(priced.reduce((a, i) => a + i.harga, 0) / priced.length) : 0;
      return { title: S.cats[k].title, avg, n: items.filter((i) => i.cat === k).length };
    });
    const maxAvg = Math.max(1, ...catPrices.map((c) => c.avg));

    const attention = [];
    items.forEach((i) => {
      if (!hasPhoto(i)) attention.push({ id: i.id, name: i.name, why: 'Belum ada foto', tone: 'text-red-700 bg-red-50' });
      if (!(i.harga > 0)) attention.push({ id: i.id, name: i.name, why: 'Harga belum diisi', tone: 'text-amber-900 bg-amber-50' });
      if (i.status === 'habis') attention.push({ id: i.id, name: i.name, why: 'Ditandai habis', tone: 'text-amber-900 bg-amber-50' });
    });

    const R = 52, C = 2 * Math.PI * R;
    return html`
      <section class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-karanba-wine to-karanba-wineDark p-6 text-white shadow-soft sm:p-8">
        <div class="pointer-events-none absolute -right-10 -top-12 h-56 w-56 rounded-full border-[28px] border-white/10"></div>
        <div class="pointer-events-none absolute -bottom-16 right-24 h-40 w-40 rounded-full border-[18px] border-white/5"></div>
        <p class="relative text-sm font-semibold text-karanba-sand">${tgl}</p>
        <h2 class="display-font relative mt-1 text-3xl font-bold sm:text-4xl">${sapa}, Karanba!</h2>
        <p class="relative mt-2 max-w-xl text-sm leading-6 text-white/80">${total} menu terdaftar, ${aktif} tampil di website. ${df.total ? `Ada ${df.total} perubahan yang belum dipublikasikan.` : 'Semua perubahan sudah dipublikasikan.'}</p>
        <div class="relative mt-5 flex flex-wrap gap-2">
          <button type="button" data-action="add-item" class="${btn} bg-karanba-cream text-karanba-wine hover:bg-white">${ic('plus', 'h-4 w-4')} Tambah menu</button>
          <a href="#/publikasi" class="${btn} border border-white/30 text-white hover:bg-white/10">${ic('rocket', 'h-4 w-4')} Publikasikan</a>
        </div>
      </section>

      <section class="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        ${kpi('box', 'Total menu', total, 'bg-rose-50 text-karanba-wine', '#/menu')}
        ${kpi('eye', 'Tampil di website', aktif, 'bg-emerald-50 text-emerald-700', '#/menu')}
        ${kpi('ban', 'Stok habis', habis, 'bg-amber-50 text-amber-700', '#/menu')}
        ${kpi('camera', 'Tanpa foto', noPhoto, 'bg-stone-100 text-stone-600', '#/foto')}
      </section>

      <section class="mt-6 grid gap-6 lg:grid-cols-3">
        <div class="${card}">
          <h3 class="font-bold text-karanba-wine">Kelengkapan menu</h3>
          <p class="text-xs text-stone-500">Menu dengan foto, isi, dan harga</p>
          <div class="mt-4 flex items-center gap-5">
            <svg viewBox="0 0 120 120" class="h-32 w-32 shrink-0 -rotate-90" role="img" aria-label="Kelengkapan ${pct} persen">
              <circle cx="60" cy="60" r="${R}" fill="none" stroke="#E7D8BC" stroke-width="12" />
              <circle cx="60" cy="60" r="${R}" fill="none" stroke="#7B2438" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}" />
            </svg>
            <div><p class="text-4xl font-bold text-karanba-wine">${pct}%</p><p class="mt-1 text-sm text-stone-600">${lengkap} dari ${total} menu lengkap</p></div>
          </div>
        </div>

        <div class="${card}">
          <h3 class="font-bold text-karanba-wine">Rata-rata harga per kategori</h3>
          <p class="text-xs text-stone-500">Dihitung dari harga yang Anda isi</p>
          <ul class="mt-4 space-y-4">
            ${catPrices.map((c) => html`
              <li>
                <div class="flex justify-between text-sm"><span class="font-semibold">${c.title}</span><span class="font-bold text-karanba-wine">${c.avg ? rupiah(c.avg) : '-'}</span></div>
                <svg viewBox="0 0 300 10" class="mt-1.5 h-2.5 w-full" preserveAspectRatio="none" aria-hidden="true"><rect width="300" height="10" rx="5" fill="#F4EBDD" /><rect width="${Math.round((c.avg / maxAvg) * 300)}" height="10" rx="5" fill="#7B2438" /></svg>
                <p class="mt-1 text-xs text-stone-500">${c.n} menu</p>
              </li>`)}
          </ul>
        </div>

        <div class="${card}">
          <h3 class="font-bold text-karanba-wine">Perlu perhatian</h3>
          <p class="text-xs text-stone-500">Klik untuk langsung mengedit</p>
          ${attention.length ? html`<ul class="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
            ${attention.slice(0, 20).map((a) => html`<li><button type="button" data-action="edit-item" data-id="${a.id}" class="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-karanba-cream"><span class="truncate font-semibold">${a.name}</span><span class="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${a.tone}">${a.why}</span></button></li>`)}
          </ul>` : html`<p class="mt-6 flex items-center gap-2 text-sm font-semibold text-emerald-700">${ic('check', 'h-4 w-4')} Semua menu sudah lengkap.</p>`}
        </div>
      </section>

      <section class="${card} mt-6">
        <h3 class="font-bold text-karanba-wine">Aktivitas terbaru</h3>
        ${S.log.length ? html`<ul class="mt-3 divide-y divide-karanba-sand/50">
          ${S.log.slice(0, 8).map((l) => html`<li class="flex items-center justify-between gap-3 py-2.5 text-sm"><span>${l.m}</span><span class="shrink-0 text-xs text-stone-500">${timeAgo(l.t)}</span></li>`)}
        </ul>` : html`<p class="mt-3 text-sm text-stone-500">Belum ada aktivitas. Coba tambah atau ubah satu menu.</p>`}
      </section>`;
  }

  /* ================= VIEW: MENU ================= */
  function filteredItems() {
    const q = ui.q.trim().toLowerCase();
    return S.items.filter((i) =>
      (ui.cat === 'all' || i.cat === ui.cat) && (ui.st === 'all' || i.status === ui.st) &&
      (!q || i.name.toLowerCase().includes(q) || i.isi.some((t) => t.toLowerCase().includes(q))));
  }

  function itemCard(i) {
    const src = imgSrc(i);
    return html`
      <li data-drop="${i.id}" class="group overflow-hidden rounded-3xl border border-karanba-sand/60 bg-white shadow-soft transition hover:-translate-y-0.5 hover:shadow-xl data-[over]:ring-4 data-[over]:ring-karanba-wine/40 ${i.status === 'sembunyi' ? 'opacity-70' : ''}">
        <div class="relative aspect-[16/9] bg-karanba-sand">
          ${src ? html`<img src="${src}" alt="" width="640" height="360" loading="lazy" class="h-full w-full object-cover ${i.status === 'habis' ? 'grayscale' : ''}" />`
            : html`<button type="button" data-action="pick-photo" data-id="${i.id}" class="flex h-full w-full flex-col items-center justify-center gap-1 text-sm font-semibold text-karanba-wine/70 transition hover:bg-karanba-taupe/30">${ic('camera', 'h-7 w-7')}Tambah foto</button>`}
          <div class="absolute left-3 top-3">${statusBadge(i.status)}</div>
          ${src ? html`<button type="button" data-action="pick-photo" data-id="${i.id}" aria-label="Ganti foto ${i.name}" title="Ganti foto" class="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-karanba-wine opacity-0 shadow transition hover:bg-white focus:opacity-100 group-hover:opacity-100">${ic('camera', 'h-4 w-4')}</button>` : ''}
        </div>
        <div class="p-4">
          <p class="text-[11px] font-bold uppercase tracking-wide text-karanba-taupe">${S.cats[i.cat].title}</p>
          <h3 class="mt-0.5 truncate text-lg font-bold">${i.name || '(tanpa nama)'}</h3>
          <p class="mt-1 text-sm text-stone-600">${i.harga > 0 ? html`<span class="font-bold text-karanba-wine">${rupiah(i.harga)}</span> ${i.satuan}` : html`<span class="font-semibold text-amber-800">Harga belum diisi</span>`} &middot; ${i.isi.length} isi</p>
          <div class="mt-3 flex items-center gap-0.5 border-t border-karanba-sand/50 pt-3">
            <button type="button" data-action="edit-item" data-id="${i.id}" class="${btnSoft} !px-3 !py-1.5">${ic('edit', 'h-4 w-4')} Edit</button>
            <span class="ml-auto flex">
              <button type="button" data-action="toggle-hide" data-id="${i.id}" class="${iconBtn}" title="${i.status === 'sembunyi' ? 'Tampilkan di website' : 'Sembunyikan dari website'}" aria-label="${i.status === 'sembunyi' ? 'Tampilkan' : 'Sembunyikan'} ${i.name}">${ic(i.status === 'sembunyi' ? 'eyeoff' : 'eye', 'h-4 w-4')}</button>
              <button type="button" data-action="toggle-soldout" data-id="${i.id}" class="${iconBtn}" title="${i.status === 'habis' ? 'Tandai tersedia' : 'Tandai habis'}" aria-label="Tandai habis atau tersedia: ${i.name}">${ic('ban', 'h-4 w-4')}</button>
              <button type="button" data-action="move-up" data-id="${i.id}" class="${iconBtn}" title="Naikkan urutan" aria-label="Naikkan ${i.name}">${ic('up', 'h-4 w-4')}</button>
              <button type="button" data-action="move-down" data-id="${i.id}" class="${iconBtn}" title="Turunkan urutan" aria-label="Turunkan ${i.name}">${ic('down', 'h-4 w-4')}</button>
              <button type="button" data-action="dup-item" data-id="${i.id}" class="${iconBtn}" title="Duplikat" aria-label="Duplikat ${i.name}">${ic('copy', 'h-4 w-4')}</button>
              <button type="button" data-action="del-item" data-id="${i.id}" class="${iconBtn} hover:!text-red-700" title="Hapus" aria-label="Hapus ${i.name}">${ic('trash', 'h-4 w-4')}</button>
            </span>
          </div>
        </div>
      </li>`;
  }

  function menuGridHtml() {
    const list = filteredItems();
    if (!list.length) {
      return html`<div class="${card} py-14 text-center"><p class="font-bold text-karanba-wine">Tidak ada menu yang cocok</p><p class="mt-1 text-sm text-stone-600">Ubah pencarian atau filter, atau tambah menu baru.</p></div>`;
    }
    return html`<ul class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">${list.map(itemCard)}</ul>`;
  }

  function viewMenu() {
    const chip = (key, label, cur, act) => html`<button type="button" data-action="${act}" data-v="${key}" aria-pressed="${cur === key}" class="rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${cur === key ? 'border-karanba-wine bg-karanba-wine text-white' : 'border-karanba-sand bg-white text-stone-700 hover:bg-karanba-cream'}">${label}</button>`;
    return html`
      ${header('Kelola Menu', 'Ubah isi, harga, status, dan foto. Seret foto ke kartu menu untuk mengganti.', html`<button type="button" data-action="add-item" class="${btnPrimary}">${ic('plus', 'h-4 w-4')} Tambah menu</button>`)}
      <div class="${card} mb-5 space-y-3">
        <div class="relative">
          <span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400">${ic('search', 'h-4 w-4')}</span>
          <input id="menu-q" data-input="q" type="search" value="${ui.q}" placeholder="Cari nama menu atau isi..." autocomplete="off" class="${inputCls} !pl-10" aria-label="Cari menu" />
        </div>
        <div class="flex flex-wrap gap-2" id="chips-cat">
          ${chip('all', 'Semua', ui.cat, 'f-cat')}
          ${Object.keys(S.cats).map((k) => chip(k, S.cats[k].title, ui.cat, 'f-cat'))}
        </div>
        <div class="flex flex-wrap gap-2" id="chips-st">
          ${chip('all', 'Semua status', ui.st, 'f-st')}
          ${chip('aktif', 'Tampil', ui.st, 'f-st')}
          ${chip('habis', 'Habis', ui.st, 'f-st')}
          ${chip('sembunyi', 'Disembunyikan', ui.st, 'f-st')}
        </div>
      </div>
      <div id="menu-grid">${menuGridHtml()}</div>`;
  }

  /* ----- Laci edit ----- */
  let draft = null;     // salinan item yang sedang diedit
  let draftNew = false;

  function previewCard(d) {
    const src = imgSrc(d);
    return html`
      <div class="overflow-hidden rounded-2xl bg-white shadow-soft">
        <div class="relative aspect-[16/9] overflow-hidden bg-karanba-sand">
          ${src ? html`<img src="${src}" alt="" class="absolute inset-0 h-full w-full object-cover ${d.status === 'habis' ? 'grayscale' : ''}" />` : html`<span class="absolute inset-0 flex items-center justify-center px-4 text-center font-bold text-karanba-wine/60">${d.name || 'Nama menu'}</span>`}
          ${d.status === 'habis' ? html`<span class="absolute right-3 top-3 rounded-full bg-karanba-ink/85 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">Habis</span>` : ''}
        </div>
        <div class="p-5">
          <h3 class="text-lg font-bold">${d.name || 'Nama menu'}</h3>
          <ul class="mt-2 list-disc space-y-1 pl-4 text-sm text-stone-600 marker:text-karanba-wine">${d.isi.map((t) => html`<li>${t}</li>`)}</ul>
          ${d.harga > 0 ? html`<p class="mt-1 flex flex-wrap items-baseline gap-x-1.5">${d.mulaiDari ? html`<span class="text-xs font-semibold text-stone-600">Mulai dari</span>` : ''}<span class="text-xl font-bold text-karanba-wine">${rupiah(d.harga)}</span><span class="text-xs font-semibold text-stone-600">${d.satuan}</span></p>` : ''}
          ${d.note ? html`<p class="mt-2 flex w-full items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold leading-5 text-amber-900">${ic('sparkle', 'mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600')}<span>${d.note}</span></p>` : ''}
        </div>
      </div>`;
  }

  const chipsHtml = (d) => html`${d.isi.map((t, n) => html`<span class="inline-flex items-center gap-1 rounded-full bg-karanba-cream px-3 py-1 text-sm font-semibold text-karanba-wine">${t}<button type="button" data-action="rm-isi" data-n="${n}" class="rounded-full p-0.5 hover:bg-karanba-sand" aria-label="Hapus ${t}">${ic('x', 'h-3 w-3')}</button></span>`)}`;

  function photoZone(d) {
    const src = imgSrc(d);
    const meta = d.photoId && S.photos[d.photoId];
    return html`
      <div data-dropzone class="rounded-2xl border-2 border-dashed border-karanba-taupe/70 bg-white p-3 transition data-[over]:border-karanba-wine data-[over]:bg-rose-50">
        <div class="relative aspect-[16/9] overflow-hidden rounded-xl bg-karanba-sand">
          ${src ? html`<img src="${src}" alt="Foto menu" class="h-full w-full object-cover" />` : html`<div class="flex h-full flex-col items-center justify-center gap-1 text-sm font-semibold text-karanba-wine/70">${ic('camera', 'h-8 w-8')}Seret foto ke sini</div>`}
        </div>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" data-action="drawer-photo" class="${btnPrimary} !py-1.5">${ic('camera', 'h-4 w-4')} ${src ? 'Ganti foto' : 'Pilih foto'}</button>
          ${src ? html`<button type="button" data-action="drawer-photo-clear" class="${btnSoft} !py-1.5">Hapus foto</button>` : ''}
        </div>
        <p class="mt-2 text-xs leading-5 text-stone-500">${meta ? `Dioptimalkan: ${meta.w}×${meta.h} px, ${fmtKB(meta.bytes)}${meta.orig ? ' (asli ' + fmtKB(meta.orig) + ')' : ''}.` : 'Foto otomatis dipotong rasio 16:9, dikecilkan, dan diubah ke WebP agar website tetap cepat.'}</p>
      </div>`;
  }

  function drawerHtml() {
    const d = draft;
    return html`
      <div class="flex h-full flex-col">
        <div class="flex items-center justify-between border-b border-karanba-sand/60 bg-white px-5 py-4">
          <h2 class="display-font text-xl font-bold text-karanba-wine">${draftNew ? 'Tambah menu' : 'Edit menu'}</h2>
          <button type="button" data-action="drawer-close" class="${iconBtn}" aria-label="Tutup">${ic('x')}</button>
        </div>
        <div class="grid flex-1 gap-6 overflow-y-auto p-5 lg:grid-cols-2">
          <div class="space-y-4">
            <div id="photo-zone">${photoZone(d)}</div>
            <label class="block"><span class="mb-1 block text-sm font-bold">Nama menu</span><input data-field="name" value="${d.name}" maxlength="60" class="${inputCls}" /></label>
            <label class="block"><span class="mb-1 block text-sm font-bold">Kategori</span>
              <select data-field="cat" class="${inputCls}">${Object.keys(S.cats).map((k) => html`<option value="${k}" ${d.cat === k ? 'selected' : ''}>${S.cats[k].title}</option>`)}</select></label>
            <div class="grid grid-cols-2 gap-3">
              <label class="block"><span class="mb-1 block text-sm font-bold">Harga (Rp)</span><input data-field="harga" type="number" min="0" step="500" inputmode="numeric" value="${d.harga || ''}" class="${inputCls}" /></label>
              <label class="block"><span class="mb-1 block text-sm font-bold">Satuan</span><input data-field="satuan" value="${d.satuan}" maxlength="20" class="${inputCls}" /></label>
            </div>
            <label class="flex items-center gap-2 text-sm font-semibold"><input data-field="mulaiDari" type="checkbox" ${d.mulaiDari ? 'checked' : ''} class="h-4 w-4 accent-karanba-wine" /> Tampilkan "Mulai dari"</label>
            <div>
              <span class="mb-1 block text-sm font-bold">Isi menu</span>
              <div id="isi-chips" class="mb-2 flex flex-wrap gap-2">${chipsHtml(d)}</div>
              <div class="flex gap-2"><input id="isi-input" data-isi maxlength="60" placeholder="Ketik lalu tekan Enter" class="${inputCls}" /><button type="button" data-action="add-isi" class="${btnSoft}">Tambah</button></div>
            </div>
            <label class="block"><span class="mb-1 block text-sm font-bold">Catatan (opsional)</span><input data-field="note" value="${d.note}" maxlength="120" class="${inputCls}" /></label>
            <fieldset>
              <legend class="mb-1 text-sm font-bold">Status</legend>
              <div class="grid grid-cols-3 gap-1 rounded-full bg-karanba-sand/50 p-1">
                ${STATUS.map((s) => html`<label class="cursor-pointer"><input type="radio" name="status" data-field="status" value="${s}" ${d.status === s ? 'checked' : ''} class="peer sr-only" /><span class="block rounded-full px-2 py-2 text-center text-xs font-bold text-stone-600 transition peer-checked:bg-karanba-wine peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-karanba-wine">${{ aktif: 'Tampil', habis: 'Habis', sembunyi: 'Sembunyi' }[s]}</span></label>`)}
              </div>
            </fieldset>
          </div>
          <div>
            <p class="mb-2 text-sm font-bold">Pratinjau di website</p>
            <div id="preview">${previewCard(d)}</div>
          </div>
        </div>
        <div class="flex justify-end gap-2 border-t border-karanba-sand/60 bg-white px-5 py-3">
          <button type="button" data-action="drawer-close" class="${btnSoft}">Batal</button>
          <button type="button" data-action="drawer-save" class="${btnPrimary}">${ic('check', 'h-4 w-4')} Simpan</button>
        </div>
      </div>`;
  }

  function openDrawer(id) {
    if (id) {
      const it = S.items.find((i) => i.id === id);
      if (!it) return;
      draft = clone(it); draftNew = false;
    } else {
      const cat = ui.cat !== 'all' && has(S.cats, ui.cat) ? ui.cat : Object.keys(S.cats)[0];
      draft = { id: uid(), cat, name: '', isi: [], note: '', harga: 0, satuan: '/box', mulaiDari: false, status: 'aktif', img: '', photoId: '', updatedAt: Date.now() };
      draftNew = true;
    }
    const dlg = $('#drawer');
    dlg.innerHTML = drawerHtml().s;
    if (!dlg.open) dlg.showModal();
    const first = dlg.querySelector('[data-field="name"]');
    if (first) first.focus();
  }
  const refreshPreview = () => { const p = $('#preview'); if (p) p.innerHTML = previewCard(draft).s; };
  const refreshPhotoZone = () => { const p = $('#photo-zone'); if (p) p.innerHTML = photoZone(draft).s; refreshPreview(); };

  function addIsi() {
    const inp = $('#isi-input');
    if (!inp) return;
    inp.value.split(',').map((t) => t.trim()).filter(Boolean).forEach((t) => { if (draft.isi.length < 20) draft.isi.push(t.slice(0, 60)); });
    inp.value = '';
    $('#isi-chips').innerHTML = chipsHtml(draft).s;
    refreshPreview();
    inp.focus();
  }

  function saveDraft() {
    const d = draft;
    const pending = $('#isi-input');
    if (pending && pending.value.trim()) addIsi();
    d.name = d.name.trim();
    if (!d.name) { toast('Nama menu wajib diisi.', 'err'); $('#drawer [data-field="name"]').focus(); return; }
    d.updatedAt = Date.now();
    if (draftNew) {
      S.items.push(d);
      log(`Menu baru: ${d.name}`);
    } else {
      const n = S.items.findIndex((i) => i.id === d.id);
      if (n < 0) return;
      const old = S.items[n];
      // pindah kategori: letakkan di akhir kategori tujuan
      if (old.cat !== d.cat) { S.items.splice(n, 1); S.items.push(d); } else S.items[n] = d;
      log(`Mengubah menu: ${d.name}`);
    }
    save();
    $('#drawer').close();
    toast('Menu disimpan.');
    render();
  }

  /* ================= VIEW: FOTO ================= */
  function viewFoto() {
    const ids = Object.keys(S.photos).filter((id) => ui.photoKind === 'all' || S.photos[id].kind === ui.photoKind).sort((a, b) => S.photos[b].created - S.photos[a].created);
    const unused = Object.keys(S.photos).filter((id) => !photoUsage(id)).length;
    const total = Object.keys(S.photos).reduce((a, id) => a + S.photos[id].bytes, 0);
    const noPhoto = S.items.filter((i) => !hasPhoto(i));
    const chip = (key, label) => html`<button type="button" data-action="f-photo" data-v="${key}" aria-pressed="${ui.photoKind === key}" class="rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${ui.photoKind === key ? 'border-karanba-wine bg-karanba-wine text-white' : 'border-karanba-sand bg-white text-stone-700 hover:bg-karanba-cream'}">${label}</button>`;
    return html`
      ${header('Galeri Foto', 'Unggah beberapa foto sekaligus, lalu pasang ke menu. Foto otomatis dioptimalkan.', html`${unused ? html`<button type="button" data-action="clean-photos" class="${btnSoft}">${ic('trash', 'h-4 w-4')} Bersihkan ${unused} foto tak terpakai</button>` : ''}<button type="button" data-action="upload-multi" class="${btnPrimary}">${ic('plus', 'h-4 w-4')} Unggah foto</button>`)}
      <div data-dropzone="multi" class="mb-5 flex flex-col items-center gap-1 rounded-3xl border-2 border-dashed border-karanba-taupe/70 bg-white px-4 py-8 text-center transition data-[over]:border-karanba-wine data-[over]:bg-rose-50">
        <span class="text-karanba-wine">${ic('camera', 'h-8 w-8')}</span>
        <p class="font-bold text-karanba-wine">Seret foto ke sini</p>
        <p class="text-sm text-stone-600">JPG, PNG, atau WebP. ${Object.keys(S.photos).length} foto tersimpan (${fmtKB(total)}).</p>
        ${noPhoto.length ? html`<p class="mt-1 text-xs font-semibold text-amber-800">${noPhoto.length} menu masih tanpa foto.</p>` : ''}
      </div>
      <div class="mb-4 flex flex-wrap gap-2">${chip('all', 'Semua')}${chip('menu', 'Foto menu')}${chip('logo', 'Logo pelanggan')}</div>
      ${ids.length ? html`<ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        ${ids.map((id) => {
          const p = S.photos[id], u = photoUsage(id);
          return html`<li class="overflow-hidden rounded-2xl border border-karanba-sand/60 bg-white shadow-soft">
            <div class="${p.kind === 'logo' ? 'aspect-[5/2] p-3' : 'aspect-[16/9]'} flex items-center justify-center bg-karanba-sand/50"><img src="${urls.get(id) || ''}" alt="" loading="lazy" class="${p.kind === 'logo' ? 'max-h-full max-w-full object-contain' : 'h-full w-full object-cover'}" /></div>
            <div class="space-y-2 p-3">
              <p class="truncate text-sm font-bold">${p.name}</p>
              <p class="text-xs text-stone-500">${p.w}×${p.h} &middot; ${fmtKB(p.bytes)} &middot; ${p.ext.toUpperCase()}</p>
              <p class="text-xs font-semibold ${u ? 'text-emerald-700' : 'text-amber-800'}">${u ? 'Dipakai: ' + u.label : 'Belum dipakai'}</p>
              <div class="flex items-center gap-2">
                ${p.kind === 'menu' ? html`<select data-assign="${id}" aria-label="Pasang foto ${p.name} ke menu" class="${inputCls} !py-1.5 !text-xs"><option value="">Pasang ke menu...</option>${S.items.map((i) => html`<option value="${i.id}">${i.name}</option>`)}</select>` : html`<span class="flex-1 text-xs text-stone-500">Dipasang dari halaman Pelanggan</span>`}
                <button type="button" data-action="del-photo" data-id="${id}" class="${iconBtn} hover:!text-red-700" title="Hapus foto" aria-label="Hapus foto ${p.name}">${ic('trash', 'h-4 w-4')}</button>
              </div>
            </div></li>`;
        })}</ul>` : html`<div class="${card} py-12 text-center text-sm text-stone-600">Belum ada foto. Unggah foto pertama Anda.</div>`}`;
  }

  /* ================= VIEW: PELANGGAN ================= */
  function custRow(c, n, list) {
    const src = logoSrc(c);
    return html`<li class="flex items-center gap-3 rounded-2xl border border-karanba-sand/60 bg-white p-3 shadow-soft">
      <div class="flex h-14 w-24 shrink-0 items-center justify-center rounded-xl bg-karanba-cream p-1.5">${src ? html`<img src="${src}" alt="" loading="lazy" class="max-h-full max-w-full object-contain" />` : html`<span class="text-xs font-bold text-karanba-taupe">Tanpa logo</span>`}</div>
      <p class="min-w-0 flex-1 truncate text-sm font-bold">${c.name}</p>
      <div class="flex shrink-0">
        <button type="button" data-action="cust-up" data-id="${c.id}" ${n === 0 ? 'disabled' : ''} class="${iconBtn}" aria-label="Naikkan ${c.name}">${ic('up', 'h-4 w-4')}</button>
        <button type="button" data-action="cust-down" data-id="${c.id}" ${n === list.length - 1 ? 'disabled' : ''} class="${iconBtn}" aria-label="Turunkan ${c.name}">${ic('down', 'h-4 w-4')}</button>
        <button type="button" data-action="cust-row" data-id="${c.id}" class="${iconBtn}" title="Pindah baris" aria-label="Pindah baris ${c.name}">${ic('swap', 'h-4 w-4')}</button>
        <button type="button" data-action="cust-edit" data-id="${c.id}" class="${iconBtn}" aria-label="Edit ${c.name}">${ic('edit', 'h-4 w-4')}</button>
        <button type="button" data-action="cust-del" data-id="${c.id}" class="${iconBtn} hover:!text-red-700" aria-label="Hapus ${c.name}">${ic('trash', 'h-4 w-4')}</button>
      </div></li>`;
  }
  function viewPelanggan() {
    const col = (row, label) => {
      const list = S.customers.filter((c) => c.row === row);
      return html`<section><h3 class="mb-3 flex items-center gap-2 font-bold text-karanba-wine">${label}<span class="rounded-full bg-karanba-cream px-2 py-0.5 text-xs">${list.length}</span></h3>
        ${list.length ? html`<ul class="space-y-3">${list.map((c, n) => custRow(c, n, list))}</ul>` : html`<p class="${card} text-sm text-stone-500">Belum ada logo di baris ini.</p>`}</section>`;
    };
    return html`
      ${header('Pelanggan', 'Logo yang berjalan di bagian "Our Customer". Baris 1 ke kiri, baris 2 ke kanan.', html`<button type="button" data-action="cust-add" class="${btnPrimary}">${ic('plus', 'h-4 w-4')} Tambah pelanggan</button>`)}
      <div class="grid gap-6 lg:grid-cols-2">${col(1, 'Baris 1 (ke kiri)')}${col(2, 'Baris 2 (ke kanan)')}</div>`;
  }

  let custDraft = null;
  function openCustModal(id) {
    const ex = id && S.customers.find((c) => c.id === id);
    custDraft = ex ? clone(ex) : { id: uid(), name: '', row: S.customers.filter((c) => c.row === 1).length <= S.customers.filter((c) => c.row === 2).length ? 1 : 2, logo: '', photoId: '' };
    custDraft._new = !ex;
    const m = $('#modal');
    m.innerHTML = custModalHtml().s;
    if (!m.open) m.showModal();
  }
  function custModalHtml() {
    const c = custDraft, src = logoSrc(c);
    return html`<div class="p-6">
      <h2 class="display-font text-xl font-bold text-karanba-wine">${c._new ? 'Tambah pelanggan' : 'Edit pelanggan'}</h2>
      <div class="mt-4 space-y-4">
        <div data-dropzone="logo" class="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-karanba-taupe/70 p-4 transition data-[over]:border-karanba-wine data-[over]:bg-rose-50">
          <div class="flex h-20 w-full items-center justify-center rounded-xl bg-karanba-cream p-2">${src ? html`<img src="${src}" alt="" class="max-h-full max-w-full object-contain" />` : html`<span class="text-sm font-semibold text-karanba-taupe">Seret logo ke sini</span>`}</div>
          <button type="button" data-action="logo-pick" class="${btnSoft} !py-1.5">${ic('camera', 'h-4 w-4')} ${src ? 'Ganti logo' : 'Pilih logo'}</button>
          <p class="text-xs text-stone-500">PNG/JPG/WebP. SVG tidak didukung di dashboard.</p>
        </div>
        <label class="block"><span class="mb-1 block text-sm font-bold">Nama pelanggan</span><input data-cfield="name" value="${c.name}" maxlength="60" class="${inputCls}" /></label>
        <label class="block"><span class="mb-1 block text-sm font-bold">Baris</span><select data-cfield="row" class="${inputCls}"><option value="1" ${c.row === 1 ? 'selected' : ''}>Baris 1 (ke kiri)</option><option value="2" ${c.row === 2 ? 'selected' : ''}>Baris 2 (ke kanan)</option></select></label>
      </div>
      <div class="mt-6 flex justify-end gap-2"><button type="button" data-action="modal-close" class="${btnSoft}">Batal</button><button type="button" data-action="cust-save" class="${btnPrimary}">Simpan</button></div></div>`;
  }

  /* ================= VIEW: PUBLIKASI ================= */
  function viewPublikasi() {
    const df = diff();
    const warn = [];
    const noPhoto = S.items.filter((i) => i.status !== 'sembunyi' && !hasPhoto(i));
    const noPrice = S.items.filter((i) => i.status !== 'sembunyi' && !(i.harga > 0));
    const emptyName = S.items.filter((i) => !i.name.trim());
    if (noPhoto.length) warn.push(`${noPhoto.length} menu tampil tanpa foto: ${noPhoto.slice(0, 3).map((i) => i.name).join(', ')}${noPhoto.length > 3 ? ', dst.' : ''}`);
    if (noPrice.length) warn.push(`${noPrice.length} menu tampil tanpa harga.`);
    if (emptyName.length) warn.push(`${emptyName.length} menu tanpa nama.`);
    const newPhotos = new Set();
    S.items.forEach((i) => i.photoId && newPhotos.add(i.photoId));
    S.customers.forEach((c) => c.photoId && newPhotos.add(c.photoId));
    const tag = (t) => ({ m: 'Menu', c: 'Pelanggan', w: 'Pesan WA' }[t] || 'Menu');
    const group = (title, list, tone) => list.length ? html`<div><p class="mb-1 text-xs font-bold uppercase tracking-wide ${tone}">${title} (${list.length})</p><ul class="space-y-1">${list.map((x) => html`<li class="flex items-center justify-between gap-2 rounded-xl bg-karanba-cream/60 px-3 py-2 text-sm"><span class="truncate font-semibold">${x.name || '(tanpa nama)'}</span><span class="shrink-0 text-xs text-stone-500">${tag(x.type)}</span></li>`)}</ul></div>` : '';
    return html`
      ${header('Publikasi', 'Website ini statis, jadi perubahan dikirim lewat paket pembaruan (data + foto baru).')}
      <div class="grid gap-6 lg:grid-cols-5">
        <div class="space-y-6 lg:col-span-3">
          <section class="${card}">
            <h3 class="font-bold text-karanba-wine">Perubahan yang belum dipublikasikan</h3>
            ${df.total ? html`<div class="mt-3 space-y-4">${group('Baru', df.added, 'text-emerald-700')}${group('Diubah', df.changed, 'text-amber-800')}${group('Dihapus', df.removed, 'text-red-700')}</div>` : html`<p class="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700">${ic('check', 'h-4 w-4')} Tidak ada perubahan. Website sudah sama dengan dashboard.</p>`}
          </section>
          ${warn.length ? html`<section class="rounded-3xl border border-amber-200 bg-amber-50 p-5"><h3 class="flex items-center gap-2 font-bold text-amber-900">${ic('alert', 'h-4 w-4')} Periksa dulu</h3><ul class="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-900">${warn.map((w) => html`<li>${w}</li>`)}</ul></section>` : ''}
          <details class="${card}"><summary class="cursor-pointer font-bold text-karanba-wine">Lihat isi data.js</summary><pre class="mt-3 max-h-80 overflow-auto rounded-xl bg-karanba-ink p-4 text-xs leading-5 text-karanba-cream">${dataJs()}</pre></details>
        </div>
        <div class="space-y-6 lg:col-span-2">
          <section class="${card}">
            <h3 class="font-bold text-karanba-wine">Langkah publikasi</h3>
            <ol class="mt-3 space-y-3 text-sm leading-6 text-stone-700">
              <li class="flex gap-3"><b class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-karanba-wine text-xs text-white">1</b><span>Unduh paket pembaruan di bawah.</span></li>
              <li class="flex gap-3"><b class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-karanba-wine text-xs text-white">2</b><span>Ekstrak ke folder website Anda, pilih <b>timpa</b> jika ditanya.</span></li>
              <li class="flex gap-3"><b class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-karanba-wine text-xs text-white">3</b><span>Seret seluruh folder website ke Netlify Drop lagi.</span></li>
              <li class="flex gap-3"><b class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-karanba-wine text-xs text-white">4</b><span>Kembali ke sini, klik <b>Tandai sudah dipublikasikan</b>.</span></li>
            </ol>
            <div class="mt-5 flex flex-col gap-2">
              <button type="button" data-action="export-zip" class="${btnPrimary}">${ic('download', 'h-4 w-4')} Unduh paket pembaruan (.zip)</button>
              <button type="button" data-action="mark-published" ${df.total ? '' : 'disabled'} class="${btnSoft} disabled:opacity-40">${ic('check', 'h-4 w-4')} Tandai sudah dipublikasikan</button>
            </div>
            <p class="mt-3 text-xs leading-5 text-stone-500">Paket berisi <b>assets/data.js</b> dan ${newPhotos.size} foto baru. Foto lama di folder Foto tidak ikut diubah.</p>
          </section>
        </div>
      </div>`;
  }

  /* ================= VIEW: PENGATURAN ================= */
  function waPreview() {
    const it = S.items.find((i) => i.status === 'aktif') || S.items[0];
    if (!it) return '';
    const v = { nama: it.name, kategori: S.cats[it.cat].title, isi: it.isi.map((t) => '- ' + t).join('\n'), catatan: it.note, harga: it.harga > 0 ? rupiah(it.harga) + it.satuan : '', foto: it.photoId || it.img ? 'https://situs-anda.netlify.app/Foto/' + (it.photoId ? photoPath(it.photoId) : it.img) : '' };
    return S.settings.waTemplate.split('\n').map((line) => {
      let empty = false;
      const out = line.replace(/\{(\w+)\}/g, (m, k) => { if (!has(v, k)) return m; if (!v[k]) empty = true; return v[k]; });
      return empty ? null : out;
    }).filter((l) => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function viewPengaturan() {
    const s = S.settings;
    return html`
      ${header('Pengaturan', 'Pesan WhatsApp, kualitas foto, dan cadangan data.')}
      <div class="grid gap-6 lg:grid-cols-2">
        <section class="${card}">
          <h3 class="font-bold text-karanba-wine">Template pesan WhatsApp</h3>
          <p class="mt-1 text-xs leading-5 text-stone-500">Placeholder: <code>{nama}</code> <code>{kategori}</code> <code>{isi}</code> <code>{harga}</code> <code>{catatan}</code> <code>{foto}</code>. Baris yang placeholder-nya kosong otomatis dibuang.</p>
          <textarea data-setting="waTemplate" rows="11" maxlength="1500" class="${inputCls} mt-3 font-mono !text-xs leading-5">${s.waTemplate}</textarea>
          <div class="mt-3 flex gap-2"><button type="button" data-action="wa-reset" class="${btnSoft} !py-1.5">Kembalikan bawaan</button></div>
          <p class="mb-1 mt-4 text-sm font-bold">Pratinjau pesan</p>
          <pre id="wa-preview" class="whitespace-pre-wrap rounded-2xl bg-emerald-50 p-4 text-xs leading-5 text-emerald-950">${waPreview()}</pre>
        </section>
        <div class="space-y-6">
          <section class="${card}">
            <h3 class="font-bold text-karanba-wine">Optimasi foto</h3>
            <label class="mt-3 block"><span class="mb-1 block text-sm font-bold">Lebar foto menu</span>
              <select data-setting="imgMax" class="${inputCls}">${[640, 800, 1024, 1280].map((n) => html`<option value="${n}" ${s.imgMax === n ? 'selected' : ''}>${n} px${n === 800 ? ' (disarankan)' : ''}</option>`)}</select></label>
            <label class="mt-3 block"><span class="mb-1 block text-sm font-bold">Kualitas: <span id="q-val">${Math.round(s.imgQuality * 100)}</span>%</span>
              <input data-setting="imgQuality" type="range" min="50" max="95" step="5" value="${Math.round(s.imgQuality * 100)}" class="w-full accent-karanba-wine" /></label>
            <p class="mt-2 text-xs text-stone-500">Berlaku untuk foto yang diunggah setelah ini.</p>
          </section>
          <section class="${card}">
            <h3 class="font-bold text-karanba-wine">Cadangan & data</h3>
            <p class="mt-1 text-xs leading-5 text-stone-500">Data dashboard hanya ada di browser ini. Unduh cadangan secara berkala, terutama sebelum membersihkan data browser.</p>
            <div class="mt-3 flex flex-wrap gap-2">
              <button type="button" data-action="backup" class="${btnPrimary}">${ic('download', 'h-4 w-4')} Unduh cadangan</button>
              <button type="button" data-action="restore" class="${btnSoft}">Pulihkan dari file</button>
            </div>
            <div class="mt-3 flex flex-wrap gap-2 border-t border-karanba-sand/50 pt-3">
              <button type="button" data-action="reload-site" class="${btnSoft} !py-1.5">Muat ulang dari website</button>
              <button type="button" data-action="reset-all" class="${btnSoft} !py-1.5 !text-red-700">Reset semua</button>
            </div>
          </section>
        </div>
      </div>`;
  }

  /* ================= ROUTER ================= */
  const ROUTES = {
    dashboard: ['Ringkasan', viewDashboard], menu: ['Menu', viewMenu], foto: ['Galeri Foto', viewFoto],
    pelanggan: ['Pelanggan', viewPelanggan], publikasi: ['Publikasi', viewPublikasi], pengaturan: ['Pengaturan', viewPengaturan]
  };
  const route = () => { const r = location.hash.replace(/^#\/?/, ''); return has(ROUTES, r) ? r : 'dashboard'; };

  function updateChrome() {
    const r = route();
    document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    const n = diff().total;
    const badge = $('#pub-badge');
    badge.classList.toggle('hidden', !n);
    badge.classList.toggle('inline-flex', !!n);
    $('#pub-badge-text').textContent = n + ' perubahan';
    $('#nav-pub-dot').classList.toggle('hidden', !n);
  }

  function render() {
    const r = route();
    $('#page-title').textContent = ROUTES[r][0];
    document.title = ROUTES[r][0] + ' · Karanba Admin';
    $('#view').innerHTML = ROUTES[r][1]().s;
    updateChrome();
  }

  function setSidebar(open) {
    $('#sidebar').classList.toggle('-translate-x-full', !open);
    $('#scrim').classList.toggle('hidden', !open);
  }


  /* ================= PENCARIAN SIDEBAR ================= */
  const PAGES = [
    ['dashboard', 'Ringkasan', 'beranda dashboard statistik kpi home'], ['menu', 'Menu', 'kelola menu harga snack lunch hampers produk'],
    ['foto', 'Galeri Foto', 'foto gambar upload unggah galeri'], ['pelanggan', 'Pelanggan', 'logo customer marquee klien'],
    ['publikasi', 'Publikasi', 'publish zip unduh perbarui website deploy'], ['pengaturan', 'Pengaturan', 'whatsapp template kualitas foto backup cadangan reset']
  ];
  let searchHits = [];
  function runSearch(q) {
    const nav = $('#nav-list'), box = $('#search-results');
    q = q.trim().toLowerCase();
    if (!q) { box.classList.add('hidden'); nav.classList.remove('hidden'); searchHits = []; return; }
    const hits = [];
    PAGES.forEach(([r, l, kw]) => { if (l.toLowerCase().includes(q) || kw.includes(q)) hits.push({ g: 'Halaman', t: l, sub: '', a: 'page', id: r, icon: { dashboard: 'home', menu: 'box', foto: 'image', pelanggan: 'users', publikasi: 'rocket', pengaturan: 'settings' }[r] }); });
    S.items.forEach((i) => {
      const inIsi = i.isi.find((t) => t.toLowerCase().includes(q));
      if (i.name.toLowerCase().includes(q) || S.cats[i.cat].title.toLowerCase().includes(q) || inIsi) hits.push({ g: 'Menu', t: i.name, sub: S.cats[i.cat].title + (inIsi && !i.name.toLowerCase().includes(q) ? ' · ' + inIsi : ''), a: 'item', id: i.id, icon: 'box' });
    });
    S.customers.forEach((c) => { if (c.name.toLowerCase().includes(q)) hits.push({ g: 'Pelanggan', t: c.name, sub: 'Baris ' + c.row, a: 'cust', id: c.id, icon: 'users' }); });
    // urutan: yang diawali kata kunci lebih dulu
    hits.sort((a, b) => (b.t.toLowerCase().startsWith(q) ? 1 : 0) - (a.t.toLowerCase().startsWith(q) ? 1 : 0));
    searchHits = hits.slice(0, 30);
    nav.classList.add('hidden'); box.classList.remove('hidden');
    let last = '';
    box.innerHTML = searchHits.length ? searchHits.map((h, n) => {
      const head = h.g !== last ? `<p class="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wider text-white/50">${esc(h.g)}</p>` : '';
      last = h.g;
      return head + html`<button type="button" role="option" data-hit="${n}" class="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-white/85 transition hover:bg-white/10 hover:text-white ${n === 0 ? 'bg-white/10' : ''}">${ic(h.icon, 'h-4 w-4 shrink-0 text-karanba-sand')}<span class="min-w-0"><span class="block truncate font-semibold">${h.t}</span>${h.sub ? html`<span class="block truncate text-xs text-white/55">${h.sub}</span>` : ''}</span></button>`.s;
    }).join('') : '<p class="px-3 py-6 text-center text-sm text-white/60">Tidak ditemukan.</p>';
  }
  function openHit(n) {
    const h = searchHits[n];
    if (!h) return;
    const inp = $('#nav-search'); inp.value = ''; runSearch('');
    setSidebar(false);
    if (h.a === 'page') { location.hash = '#/' + h.id; return; }
    if (h.a === 'item') { if (route() !== 'menu') location.hash = '#/menu'; setTimeout(() => openDrawer(h.id), 0); return; }
    if (h.a === 'cust') { if (route() !== 'pelanggan') location.hash = '#/pelanggan'; setTimeout(() => openCustModal(h.id), 0); }
  }
  function setCollapsed(on) {
    document.body.toggleAttribute('data-collapsed', on);
    try { localStorage.setItem('karanba-admin-collapsed', on ? '1' : '0'); } catch (e) { /* abaikan */ }
  }
  try { if (localStorage.getItem('karanba-admin-collapsed') === '1') document.body.setAttribute('data-collapsed', ''); } catch (e) { /* abaikan */ }

  window.addEventListener('hashchange', () => { setSidebar(false); render(); window.scrollTo(0, 0); });

  /* ================= EVENT ================= */
  let photoTarget = null;   // { type: 'item'|'draft'|'cust', id }
  const itemById = (id) => S.items.find((i) => i.id === id);
  const idxOf = (id) => S.items.findIndex((i) => i.id === id);

  function moveItem(id, dir) {
    const n = idxOf(id);
    if (n < 0) return;
    const cat = S.items[n].cat;
    let m = n + dir;
    while (m >= 0 && m < S.items.length && S.items[m].cat !== cat) m += dir;
    if (m < 0 || m >= S.items.length) return;
    [S.items[n], S.items[m]] = [S.items[m], S.items[n]];
    save(); renderGrid();
  }
  function moveCust(id, dir) {
    const c = S.customers.find((x) => x.id === id);
    if (!c) return;
    const n = S.customers.indexOf(c);
    let m = n + dir;
    while (m >= 0 && m < S.customers.length && S.customers[m].row !== c.row) m += dir;
    if (m < 0 || m >= S.customers.length) return;
    [S.customers[n], S.customers[m]] = [S.customers[m], S.customers[n]];
    save(); render();
  }
  const renderGrid = () => { const g = $('#menu-grid'); if (g) g.innerHTML = menuGridHtml().s; updateChrome(); };

  async function setItemPhoto(itemId, file) {
    try {
      const id = await addPhoto(file, 'menu');
      const it = itemById(itemId);
      if (!it) return;
      it.photoId = id; it.updatedAt = Date.now();
      log(`Foto baru untuk ${it.name}`);
      save(); render();
      toast('Foto dipasang ke ' + it.name);
    } catch (e) { toast(e.message, 'err'); }
  }

  async function handleFiles(files, ctx) {
    files = [...files];
    if (!files.length) return;
    if (ctx.type === 'item') return setItemPhoto(ctx.id, files[0]);
    if (ctx.type === 'draft') {
      try {
        const id = await addPhoto(files[0], 'menu');
        draft.photoId = id;
        save(); refreshPhotoZone();
      } catch (e) { toast(e.message, 'err'); }
      return;
    }
    if (ctx.type === 'cust') {
      try {
        const id = await addPhoto(files[0], 'logo');
        custDraft.photoId = id;
        save(); $('#modal').innerHTML = custModalHtml().s;
      } catch (e) { toast(e.message, 'err'); }
      return;
    }
    if (ctx.type === 'multi') {
      let ok = 0;
      for (const f of files) {
        try { await addPhoto(f, 'menu'); ok++; } catch (e) { toast(e.message, 'err'); }
      }
      if (ok) { log(`Mengunggah ${ok} foto`); save(); render(); toast(ok + ' foto diunggah.'); }
    }
  }

  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const a = t.dataset.action, id = t.dataset.id;
    switch (a) {
      case 'collapse': setCollapsed(!document.body.hasAttribute('data-collapsed')); break;
      case 'expand-search': setCollapsed(false); setTimeout(() => $('#nav-search').focus(), 320); break;
      case 'sidebar': setSidebar($('#sidebar').classList.contains('-translate-x-full')); break;
      case 'f-cat': ui.cat = t.dataset.v; render(); break;
      case 'f-st': ui.st = t.dataset.v; render(); break;
      case 'f-photo': ui.photoKind = t.dataset.v; render(); break;
      case 'add-item': openDrawer(null); break;
      case 'edit-item': openDrawer(id); break;
      case 'toggle-hide': { const it = itemById(id); it.status = it.status === 'sembunyi' ? 'aktif' : 'sembunyi'; log(`${it.status === 'sembunyi' ? 'Menyembunyikan' : 'Menampilkan'} ${it.name}`); save(); renderGrid(); break; }
      case 'toggle-soldout': { const it = itemById(id); it.status = it.status === 'habis' ? 'aktif' : 'habis'; log(`${it.name} ${it.status === 'habis' ? 'ditandai habis' : 'tersedia lagi'}`); save(); renderGrid(); break; }
      case 'move-up': moveItem(id, -1); break;
      case 'move-down': moveItem(id, 1); break;
      case 'dup-item': {
        const it = itemById(id), c = clone(it);
        c.id = uid(); c.name = it.name + ' (salinan)'; c.updatedAt = Date.now();
        S.items.splice(idxOf(id) + 1, 0, c);
        log(`Menduplikat ${it.name}`); save(); renderGrid(); toast('Menu diduplikat.');
        break;
      }
      case 'del-item': {
        const it = itemById(id);
        if (await ask('Hapus menu?', `"${it.name}" akan dihapus dari dashboard. Website berubah setelah Anda publikasikan.`, 'Hapus')) {
          S.items.splice(idxOf(id), 1); log(`Menghapus menu ${it.name}`); save(); renderGrid(); toast('Menu dihapus.');
        }
        break;
      }
      case 'pick-photo': photoTarget = { type: 'item', id }; $('#file-photo').click(); break;
      case 'drawer-photo': photoTarget = { type: 'draft' }; $('#file-photo').click(); break;
      case 'drawer-photo-clear': draft.photoId = ''; draft.img = ''; refreshPhotoZone(); break;
      case 'drawer-close': $('#drawer').close(); break;
      case 'drawer-save': saveDraft(); break;
      case 'add-isi': addIsi(); break;
      case 'rm-isi': draft.isi.splice(Number(t.dataset.n), 1); $('#isi-chips').innerHTML = chipsHtml(draft).s; refreshPreview(); break;
      case 'upload-multi': $('#file-multi').click(); break;
      case 'clean-photos': {
        const un = Object.keys(S.photos).filter((p) => !photoUsage(p));
        if (await ask('Hapus foto tak terpakai?', `${un.length} foto yang belum dipasang ke menu atau pelanggan akan dihapus.`, 'Hapus')) {
          for (const p of un) await dropPhoto(p);
          log(`Membersihkan ${un.length} foto`); save(); render();
        }
        break;
      }
      case 'del-photo': {
        const u = photoUsage(id);
        if (await ask('Hapus foto?', u ? `Foto ini dipakai oleh "${u.label}". Menu itu akan kembali tanpa foto baru.` : 'Foto akan dihapus permanen dari dashboard.', 'Hapus')) { await dropPhoto(id); save(); render(); }
        break;
      }
      case 'cust-add': openCustModal(null); break;
      case 'cust-edit': openCustModal(id); break;
      case 'cust-up': moveCust(id, -1); break;
      case 'cust-down': moveCust(id, 1); break;
      case 'cust-row': { const c = S.customers.find((x) => x.id === id); c.row = c.row === 1 ? 2 : 1; save(); render(); break; }
      case 'cust-del': {
        const c = S.customers.find((x) => x.id === id);
        if (await ask('Hapus pelanggan?', `Logo "${c.name}" akan dihapus dari daftar.`, 'Hapus')) { S.customers = S.customers.filter((x) => x.id !== id); log(`Menghapus pelanggan ${c.name}`); save(); render(); }
        break;
      }
      case 'logo-pick': photoTarget = { type: 'cust' }; $('#file-photo').click(); break;
      case 'modal-close': $('#modal').close(); break;
      case 'cust-save': {
        const c = custDraft;
        c.name = c.name.trim();
        if (!c.name) { toast('Nama pelanggan wajib diisi.', 'err'); break; }
        if (!c.photoId && !c.logo) { toast('Tambahkan logo terlebih dahulu.', 'err'); break; }
        const isNew = c._new; delete c._new;
        if (isNew) S.customers.push(c); else S.customers[S.customers.findIndex((x) => x.id === c.id)] = c;
        log(`${isNew ? 'Menambah' : 'Mengubah'} pelanggan ${c.name}`); save(); $('#modal').close(); render(); toast('Pelanggan disimpan.');
        break;
      }
      case 'export-zip': { t.disabled = true; try { const n = await exportZip(); toast(`Paket berisi ${n} berkas diunduh.`); render(); } catch (err) { toast('Gagal membuat paket: ' + err.message, 'err'); } t.disabled = false; break; }
      case 'mark-published': S.pub = signatures(S); log('Menandai perubahan sudah dipublikasikan'); save(); render(); toast('Ditandai sudah dipublikasikan.'); break;
      case 'wa-reset': S.settings.waTemplate = DEFAULT_WA; save(); render(); break;
      case 'backup': await backup(); break;
      case 'restore': $('#file-restore').click(); break;
      case 'reload-site':
        if (await ask('Muat ulang dari website?', 'Data dashboard diganti dengan isi assets/data.js yang ada di website. Foto yang diunggah dari dashboard akan dihapus.', 'Muat ulang')) { await resetAll(); toast('Data dimuat dari website.'); }
        break;
      case 'reset-all':
        if (await ask('Reset semua data?', 'Semua perubahan dan foto di dashboard ini dihapus, lalu data dimuat ulang dari website.', 'Reset')) { await resetAll(); toast('Dashboard direset.'); }
        break;
      case 'confirm-yes': closeConfirm(true); break;
      case 'confirm-no': closeConfirm(false); break;
      default: break;
    }
  });

  async function resetAll() {
    for (const id of Object.keys(S.photos)) await dropPhoto(id);
    try { await idb('readwrite', (s) => s.clear()); } catch (e) { /* abaikan */ }
    S = seed(); save(); render();
  }

  /* Cadangan */
  const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  async function backup() {
    const photos = {};
    for (const [id, b] of blobs) photos[id] = { type: b.type, b64: toB64(new Uint8Array(await b.arrayBuffer())) };
    download(new Blob([JSON.stringify({ app: 'karanba-admin', v: 1, state: S, photos })], { type: 'application/json' }), `karanba-cadangan-${new Date().toISOString().slice(0, 10)}.json`);
    toast('Cadangan diunduh.');
  }
  async function restore(file) {
    try {
      if (file.size > 150 * 1048576) throw new Error('File terlalu besar.');
      const j = JSON.parse(await file.text());
      if (!j || j.app !== 'karanba-admin' || !j.state) throw new Error('Bukan file cadangan Karanba.');
      const st = normalize(j.state);
      for (const id of Object.keys(S.photos)) await dropPhoto(id);
      S = st;
      for (const id of Object.keys(S.photos)) {
        const p = j.photos && j.photos[id];
        if (!p || typeof p.b64 !== 'string' || !/^image\/(webp|png|jpeg)$/.test(p.type)) { delete S.photos[id]; continue; }
        const bin = atob(p.b64), u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        const b = new Blob([u], { type: p.type });
        setBlob(id, b);
        try { await idb('readwrite', (s) => s.put(b, id)); } catch (e) { /* abaikan */ }
      }
      save(); render(); toast('Data berhasil dipulihkan.');
    } catch (e) { toast('Gagal memulihkan: ' + e.message, 'err'); }
  }

  /* Input */
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'nav-search') { runSearch(t.value); return; }
    if (t.dataset.input === 'q') { ui.q = t.value; renderGrid(); return; }
    if (t.dataset.field && draft) {
      const f = t.dataset.field;
      if (f === 'harga') draft.harga = Math.max(0, Math.round(Number(t.value) || 0));
      else if (f === 'mulaiDari') draft.mulaiDari = t.checked;
      else if (f === 'status') { if (t.checked) draft.status = t.value; }
      else if (f === 'cat') draft.cat = has(S.cats, t.value) ? t.value : draft.cat;
      else draft[f] = t.value;
      refreshPreview();
      return;
    }
    if (t.dataset.cfield && custDraft) { custDraft[t.dataset.cfield] = t.dataset.cfield === 'row' ? (Number(t.value) === 2 ? 2 : 1) : t.value; return; }
    if (t.dataset.setting) {
      const k = t.dataset.setting;
      if (k === 'waTemplate') { S.settings.waTemplate = t.value; $('#wa-preview').textContent = waPreview(); }
      if (k === 'imgMax') S.settings.imgMax = Number(t.value);
      if (k === 'imgQuality') { S.settings.imgQuality = clamp(Number(t.value) / 100, 0.5, 0.95); $('#q-val').textContent = t.value; }
      save(); updateChrome();
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.assign !== undefined) {
      const it = itemById(t.value);
      if (it) { it.photoId = t.dataset.assign; it.updatedAt = Date.now(); log(`Foto dipasang ke ${it.name}`); save(); render(); toast('Foto dipasang ke ' + it.name); }
    }
    if (t.dataset.field === 'status' || t.dataset.field === 'cat') { /* sudah ditangani oleh 'input' */ }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) {
      e.preventDefault();
      if (document.body.hasAttribute('data-collapsed')) setCollapsed(false);
      setSidebar(true);
      setTimeout(() => $('#nav-search').focus(), 50);
      return;
    }
    if (e.target.id === 'nav-search') {
      if (e.key === 'Enter') { e.preventDefault(); openHit(0); }
      else if (e.key === 'Escape') { e.target.value = ''; runSearch(''); }
      return;
    }
    if (e.target.matches && e.target.matches('[data-isi]')) {
      if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addIsi(); }
      else if (e.key === 'Backspace' && !e.target.value && draft && draft.isi.length) { draft.isi.pop(); $('#isi-chips').innerHTML = chipsHtml(draft).s; refreshPreview(); }
    }
  });

  /* File input */
  $('#file-photo').addEventListener('change', (e) => { const f = [...e.target.files]; const ctx = photoTarget; e.target.value = ''; if (ctx) handleFiles(f, ctx); });
  $('#file-multi').addEventListener('change', (e) => { const f = [...e.target.files]; e.target.value = ''; handleFiles(f, { type: 'multi' }); });
  $('#file-restore').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); });

  /* Seret & lepas */
  const hasFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  const dropCtx = (el) => {
    if (el.dataset.drop) return { type: 'item', id: el.dataset.drop };
    const z = el.dataset.dropzone;
    if (z === 'multi') return { type: 'multi' };
    if (z === 'logo') return { type: 'cust' };
    return { type: 'draft' };
  };
  document.addEventListener('dragover', (e) => {
    const el = e.target.closest && e.target.closest('[data-drop],[data-dropzone]');
    if (el && hasFiles(e)) { e.preventDefault(); el.setAttribute('data-over', ''); }
  });
  document.addEventListener('dragleave', (e) => {
    const el = e.target.closest && e.target.closest('[data-drop],[data-dropzone]');
    if (el && !el.contains(e.relatedTarget)) el.removeAttribute('data-over');
  });
  document.addEventListener('drop', (e) => {
    const el = e.target.closest && e.target.closest('[data-drop],[data-dropzone]');
    if (el && hasFiles(e)) { e.preventDefault(); el.removeAttribute('data-over'); handleFiles(e.dataTransfer.files, dropCtx(el)); }
    else if (hasFiles(e)) e.preventDefault(); // cegah browser membuka file
  });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });

  $('#search-results').addEventListener('click', (e) => { const b = e.target.closest('[data-hit]'); if (b) openHit(Number(b.dataset.hit)); });
  $('#scrim').addEventListener('click', () => setSidebar(false));
  $('#drawer').addEventListener('close', () => { draft = null; });

  /* ================= MULAI ================= */
  async function init() {
    load();
    await loadPhotos();
    save();
    render();
    if (!idbOk) toast('Penyimpanan foto di browser ini dibatasi. Foto hanya bertahan selama tab terbuka.', 'err');
  }
  init();
})();
