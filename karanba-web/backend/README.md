# Backend Karanba (Golang) — peta penempatan

Folder ini **belum berisi kode**. Isinya peta lokasi: file Go mana dibuat di mana, dan di mana koneksi PostgreSQL berada.

## Alur data

```
HP / Tablet (frontend/public)        Dashboard Admin (admin/)
        │  fetch /api/v1/...                │  fetch /api/v1/admin/...
        └──────────────┬────────────────────┘
                       ▼
            API Golang  (backend/)       ← satu-satunya yang boleh akses database
                       │  pgx (pool koneksi)
                       ▼
               PostgreSQL (database)
```

> Frontend dan Dashboard Admin **tidak terhubung langsung** ke PostgreSQL.
> Keduanya memanggil API Go. Dengan begitu password database tidak pernah ada di browser,
> dan semua harga dihitung ulang di server.

## Struktur folder & lokasi file

```
backend/
├── cmd/
│   └── server/
│       └── main.go                 ← TITIK MULAI server: baca config, buka koneksi DB,
│                                      daftarkan route /api/v1/*, sajikan frontend/public
├── internal/
│   ├── config/
│   │   └── config.go               ← baca variabel dari .env (DATABASE_URL, PORT, kunci API)
│   ├── database/
│   │   └── postgres.go             ← ★ KONEKSI POSTGRESQL di sini (pgxpool.New(DATABASE_URL))
│   ├── handler/                    ← menerima request HTTP & mengirim JSON
│   │   ├── menu_handler.go         ← GET  /api/v1/menu
│   │   ├── shipping_handler.go     ← POST /api/v1/shipping/quote
│   │   ├── order_handler.go        ← POST /api/v1/orders, GET /api/v1/orders/{no}
│   │   ├── payment_handler.go      ← POST /api/v1/payments, POST /api/v1/payments/callback
│   │   └── admin_handler.go        ← /api/v1/admin/* (menu, harga, stok, pesanan)
│   ├── service/                    ← aturan bisnis
│   │   ├── pricing_service.go      ← hitung ulang harga box, add-on, ongkir, total
│   │   ├── order_service.go        ← validasi isi box (kapasitas, slot minuman), buat order
│   │   └── shipping_service.go     ← pilih kurir & hitung jarak
│   ├── repository/                 ← SEMUA query SQL ada di sini (pakai pool dari database/)
│   │   ├── menu_repository.go
│   │   ├── order_repository.go
│   │   └── payment_repository.go
│   ├── model/                      ← struct Go: Box, Item, LunchBox, Order, OrderItem, Payment
│   ├── middleware/                 ← CORS, logging, rate limit, auth admin (JWT/session)
│   └── integration/                ← panggilan ke layanan luar
│       ├── lalamove.go
│       ├── gosend.go
│       ├── grab.go
│       ├── payment_gateway.go      ← mis. Midtrans / Xendit
│       └── whatsapp.go             ← notifikasi status ke pelanggan
├── migrations/
│   └── 001_init.up.sql             ← tabel: snack_boxes, snack_items, lunch_boxes,
│                                      lunch_choices, addons, orders, order_items,
│                                      order_item_options, payments, admins
├── .env.example                    ← contoh isi .env (salin jadi .env, JANGAN di-commit)
├── go.mod
└── go.sum
```

## ★ Lokasi koneksi database

| Apa | Di mana |
|---|---|
| Alamat & password database | `backend/.env` → `DATABASE_URL` (lihat `.env.example`) |
| Membaca `DATABASE_URL` | `backend/internal/config/config.go` |
| Membuka koneksi (pool) | `backend/internal/database/postgres.go` |
| Koneksi dibuka saat server start | `backend/cmd/server/main.go` |
| Query SQL memakai koneksi itu | `backend/internal/repository/*.go` |
| Struktur tabel | `backend/migrations/*.sql` |

## Endpoint yang dipanggil frontend

Sudah disiapkan di `frontend/public/js/api.js` (tinggal ganti data lokal dengan `fetch`):

| Method | Endpoint | Handler Go |
|---|---|---|
| GET | `/api/v1/menu` | `handler/menu_handler.go` |
| POST | `/api/v1/shipping/quote` | `handler/shipping_handler.go` |
| POST | `/api/v1/orders` | `handler/order_handler.go` |
| GET | `/api/v1/orders/{orderNo}` | `handler/order_handler.go` |
| POST | `/api/v1/payments` | `handler/payment_handler.go` |
| POST | `/api/v1/payments/callback` | `handler/payment_handler.go` (dipanggil payment gateway) |

## Aturan penting

- Backend **selalu menghitung ulang** harga dari database. Total dari browser hanya tampilan.
- Validasi isi box di server: jumlah slot sesuai jenis box, 1 slot minuman, minuman yang diizinkan.
- `.env` berisi rahasia (password DB, kunci payment gateway & kurir): jangan diunggah ke Git.
