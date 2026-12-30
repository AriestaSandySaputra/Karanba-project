// ============================================================================
// LAPISAN API → BACKEND GOLANG
// ----------------------------------------------------------------------------
// Semua komunikasi frontend ke server lewat file ini SAJA.
// Frontend TIDAK PERNAH terhubung langsung ke PostgreSQL.
// Alurnya:  Browser (frontend) → API Go (backend/) → PostgreSQL
//
// Lokasi kode backend (lihat backend/README.md):
//   Server & routing        : backend/cmd/server/main.go
//   Koneksi database        : backend/internal/database/postgres.go   (baca DATABASE_URL dari backend/.env)
//   Handler per endpoint    : backend/internal/handler/*.go
//
// Saat ini fungsi-fungsi di bawah masih memakai data lokal (js/data.js) agar
// tampilan bisa dicoba tanpa server. Ganti isi fungsi dengan fetch() ke
// API_BASE saat backend sudah siap — tampilan (js/app.js) tidak perlu diubah.
// ============================================================================

import { SNACK_BOXES, SNACK_ITEMS, LUNCH_BOXES, COURIERS } from './data.js';

export const API_BASE = '/api/v1'; // dilayani oleh backend Go

// GET /api/v1/menu
// Handler Go : backend/internal/handler/menu_handler.go
// Query DB   : backend/internal/repository/menu_repository.go
export async function getMenu() {
  // return (await fetch(`${API_BASE}/menu`)).json();
  return { snackBoxes: SNACK_BOXES, snackItems: SNACK_ITEMS, lunchBoxes: LUNCH_BOXES };
}

// POST /api/v1/shipping/quote   body: { address, lat, lng, totalBoxes }
// Handler Go : backend/internal/handler/shipping_handler.go
// Integrasi  : backend/internal/integration/lalamove.go, gosend.go, grab.go
// Simulasi lokal: jarak dihitung dari teks alamat (BUKAN jarak asli).
export function quoteShipping(address) {
  if (!address || address.trim().length < 8) return { km: null, quotes: [] };
  let h = 0;
  for (const ch of address) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  const km = 2 + (h % 180) / 10;
  const quotes = COURIERS.map((c) => ({
    ...c,
    fee: Math.ceil((c.base + c.perKm * km) / 500) * 500,
    eta: Math.round(15 + km * c.speed)
  }));
  return { km, quotes };
}

// POST /api/v1/orders   body: { mode, items, customer, schedule, shipping }
// Handler Go : backend/internal/handler/order_handler.go
// Penting    : backend MENGHITUNG ULANG semua harga (backend/internal/service/pricing_service.go),
//              jangan percaya total dari browser.
// Tabel      : orders, order_items, order_item_options (backend/migrations/)
export async function createOrder(payload) {
  // return (await fetch(`${API_BASE}/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })).json();
  const d = new Date();
  const no = 'KRB-' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(Math.floor(Math.random() * 9000) + 1000);
  return { orderNo: no, status: 'pending_payment' };
}

// POST /api/v1/payments   body: { orderNo, method }
// Handler Go : backend/internal/handler/payment_handler.go
// Integrasi  : backend/internal/integration/payment_gateway.go
// Callback   : POST /api/v1/payments/callback (dipanggil payment gateway, bukan browser)
export async function createPayment(orderNo, method) {
  // return (await fetch(`${API_BASE}/payments`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderNo, method }) })).json();
  return { orderNo, method, status: 'paid' };
}

// GET /api/v1/orders/{orderNo}
// Handler Go : backend/internal/handler/order_handler.go
export async function getOrderStatus(orderNo) {
  // return (await fetch(`${API_BASE}/orders/${encodeURIComponent(orderNo)}`)).json();
  return { orderNo, status: 'preparing' };
}
