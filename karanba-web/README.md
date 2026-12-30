# Karanba — Web Order Snack Box & Lunch Box

Web order untuk HP dan tablet. Dibangun dengan **HTML + Tailwind CSS v4 + JavaScript biasa (tanpa framework)** supaya ringan:
CSS ±6 KB dan JS ±20 KB setelah gzip. Tidak ada gambar besar; ilustrasi box memakai CSS & SVG.

## Struktur proyek

```
karanba-web/
├── frontend/                 ← halaman order (SUDAH DIBUAT)
│   ├── public/               ← folder yang di-deploy / disajikan ke pengunjung
│   │   ├── index.html
│   │   ├── assets/app.css    ← hasil build Tailwind (jangan diedit manual)
│   │   └── js/
│   │       ├── app.js        ← tampilan & alur: Beranda → Menu → Keranjang → Data → Bayar → Status
│   │       ├── api.js        ← ★ SEMUA panggilan ke backend Go ada di sini
│   │       └── data.js       ← data menu sementara (nanti diganti GET /api/v1/menu)
│   ├── src/input.css         ← sumber Tailwind + warna/font brand
│   └── package.json
├── backend/                  ← API Golang (BELUM ADA KODE — lihat backend/README.md)
│   ├── README.md             ← peta lokasi file Go & koneksi PostgreSQL
│   └── .env.example          ← ★ DATABASE_URL (alamat koneksi PostgreSQL)
└── admin/                    ← Dashboard Admin (belum dibuat — lihat admin/README.md)
```

## Arsitektur

```
Menu Order (frontend)  ─┐
                        ├──►  API Golang (backend)  ──►  PostgreSQL
Dashboard Admin (admin) ┘
```

Menu Order dan Dashboard Admin **tidak langsung ke database**. Semuanya lewat API Go,
supaya password database aman dan harga selalu dihitung ulang di server.

## Menjalankan frontend

```bash
cd frontend
npm install
npm run build      # build CSS Tailwind (minified) ke public/assets/app.css
npm run serve      # buka http://localhost:5173
```

Saat mengedit tampilan: `npm run dev` (CSS ikut ter-build otomatis setiap file berubah).

Halaman memakai ES modules, jadi harus dibuka lewat server (bukan klik dua kali `index.html`).

## Saat backend Go siap

1. Buka `frontend/public/js/api.js`.
2. Di tiap fungsi, aktifkan baris `fetch(...)` yang sudah ditulis sebagai komentar, hapus data lokalnya.
3. `app.js` tidak perlu diubah.
4. Produksi: API Go bisa sekaligus menyajikan folder `frontend/public` (satu domain, tanpa masalah CORS),
   atau taruh `frontend/public` di Nginx/CDN dan arahkan `/api/` ke server Go.

## Responsif

- HP (< 768 px): satu kolom, tombol Keranjang/Beli menempel di bawah layar.
- Tablet (≥ 768 px): pembuat box dua kolom — pilihan di kiri, ringkasan harga & jumlah box di kanan (menempel saat digulir).
- Desktop (≥ 1024 px): grid menu lebih lebar, isi tetap di tengah (maks. 1024 px).

## Yang masih contoh / perlu data asli

- Harga beberapa item snack (ditandai `// contoh` di `data.js`), tarif kurir, alamat lengkap dapur.
- Jarak ongkir masih simulasi; versi asli dihitung backend dari koordinat via API kurir.
- Logo & foto produk asli (sekarang logo memakai font Yesteryear + ikon daun).
