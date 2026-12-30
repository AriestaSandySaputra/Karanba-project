# Dashboard Admin Karanba (belum dibuat)

Tempat untuk aplikasi Dashboard Admin. Dashboard memakai backend Go yang sama dengan halaman order:

```
Dashboard Admin (admin/)  →  /api/v1/admin/*  →  backend/internal/handler/admin_handler.go  →  PostgreSQL
```

Dashboard **tidak** terhubung langsung ke database.

Rencana fitur:
- Login admin (dicek di `backend/internal/middleware/`)
- Kelola jenis box, item snack, menu lunch box, harga & add-on
- Daftar pesanan masuk + ubah status (disiapkan → dikirim / siap diambil → selesai)
- Rekap penjualan

Bisa dibangun dengan stack yang sama: HTML + Tailwind CSS + JS ringan.
