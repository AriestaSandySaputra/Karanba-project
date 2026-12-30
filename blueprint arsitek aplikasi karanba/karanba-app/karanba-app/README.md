# Karanba — Website + Dashboard Admin

Go (`net/http`) · PostgreSQL · Tailwind CSS · HTML statis + JSON API (tanpa framework frontend).

## Struktur

```
karanba-app/
├── web/                          ← FRONTEND (tampilan)
│   ├── main_page.html            halaman utama publik         → /
│   ├── order_menu.html           halaman pesan menu           → /order-menu
│   ├── login_admin.html          login admin                  → /admin/login
│   ├── dashboard_admin.html      dashboard admin              → /admin/
│   ├── static/
│   │   ├── app.js                JS website publik
│   │   ├── order.js              keranjang + kirim pesanan
│   │   ├── login.js              form login
│   │   ├── admin.js              dashboard (memanggil /api/admin/*)
│   │   ├── styles.css            HASIL build Tailwind (jangan diedit)
│   │   └── fonts/                font self-host
│   ├── tailwind/                 sumber CSS (input.css, tailwind.config.js, package.json)
│   └── embed.go                  html + static ikut masuk ke binary
├── backend/                      ← BACKEND (Go)
│   ├── main.go  routes.go  config.go
│   ├── database/                 MODEL: query PostgreSQL (menu, customer, order, photo, setting, user)
│   ├── controller/               CONTROLLER: ordermenu.go (publik), admin_*.go (admin)
│   ├── middleware/               auth sesi, CSRF/Origin, rate limit, header keamanan
│   ├── service/                  hash sandi (bcrypt), validasi & simpan gambar
│   ├── memstore/                 penyimpan di memori untuk demo/tes tanpa database
│   └── migrations/               0001_init.sql, 0002_seed.sql (otomatis dijalankan saat start)
├── uploads/                      foto hasil unggahan admin (di luar web/, tidak ikut binary)
├── Dockerfile  docker-compose.yml  Makefile  .env.example
```

Foto bawaan website (folder `Foto/` milik Anda) ditaruh di `uploads/` — struktur sama, mis.
`uploads/hampers1.jpg`, `uploads/logo/Karanba.png`. Foto unggahan admin masuk ke `uploads/menu/` dan `uploads/logo/`.
Semuanya disajikan di `/Foto/...`.

## Menjalankan

**Demo cepat tanpa database** (data contoh di memori, hilang saat server berhenti):

```bash
make css      # sekali saja / setiap mengubah HTML atau JS (butuh Node)
make demo     # http://localhost:8080  — admin: admin@contoh.com / sandi-demo-12345
```

**Dengan PostgreSQL:**

```bash
cp .env.example .env     # isi password DB, ADMIN_EMAIL, ADMIN_PASSWORD, WA_NUMBER
make db-up               # PostgreSQL di Docker
make run                 # migrasi + seed otomatis, admin pertama dibuat dari .env
```

Produksi: `docker compose up -d --build` dengan `APP_ENV=production` dan `COOKIE_SECURE=true` (di belakang HTTPS).
Mode memori ditolak saat `APP_ENV=production`.

Tailwind di-build, bukan CDN. Pastikan class ditulis utuh (bukan disusun dari string) di file yang dipindai:
`web/*.html` dan `web/static/{app,admin,order,login}.js`.

## API

| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/public/menu` | menu tampil (tanpa yang disembunyikan) + kategori |
| POST | `/api/public/orders` | buat pesanan; harga dihitung ulang server; mengembalikan `waUrl` |
| POST | `/api/admin/login` · `/logout` | sesi cookie HttpOnly, SameSite=Lax |
| GET | `/api/admin/me` | profil + token CSRF (kirim di header `X-CSRF-Token`) |
| GET | `/api/admin/dashboard` | statistik + pesanan terbaru |
| GET/POST | `/api/admin/menu` | daftar, buat (multipart, foto opsional) |
| GET/POST/DELETE | `/api/admin/menu/{id}` | ambil, ubah (POST multipart), hapus |
| PATCH | `/api/admin/menu/{id}/status` | ubah status aktif/habis/sembunyi |
| GET/POST · DELETE | `/api/admin/customers` · `/customers/{id}` | logo pelanggan |
| GET | `/api/admin/orders` | pesanan |
| GET/PUT | `/api/admin/settings` | pengaturan (template pesan WA, dll.) |
| GET | `/healthz` | cek hidup |

## Keamanan yang sudah ada

Sandi bcrypt · sesi token di-hash di DB · cookie HttpOnly · CSRF (cek Origin + header token) · rate limit login & pesanan ·
batas ukuran body · CSP ketat (tanpa script/style inline) · validasi gambar lewat isi file (bukan ekstensi), nama acak ·
query berparameter · harga pesanan tidak dipercaya dari browser.

## Status & yang belum ada (jujur)

Diuji: `go vet` + `go test` (alur login, CSRF, rate limit, CRUD menu + upload, pesanan, header), uji browser
Chromium (desktop & HP) pada mode memori, dan skema/query SQL pada PostgreSQL 16 asli.

Belum teruji / belum ada:
- Kompilasi saya memakai modul pengganti (jaringan terbatas), jadi **driver pgx dan bcrypt asli belum pernah dijalankan**.
  Jalankan `go mod tidy && go test ./...` sekali di mesin Anda; ini juga membuat `go.sum`.
- Aplikasi belum dites langsung ke PostgreSQL lewat Go (hanya SQL-nya).
- Belum dibuat ulang di admin baru: pencarian & tombol minimize sidebar, ubah/urut ulang pelanggan, galeri foto, urutan menu,
  `audit_log` (tabel ada, belum diisi), pengubahan ukuran foto di server (saat ini di browser).
- Tidak ada ubah status pesanan di dashboard (kolom `status` sudah ada di DB).
