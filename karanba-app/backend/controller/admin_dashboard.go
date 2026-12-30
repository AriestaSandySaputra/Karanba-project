package controller

import (
	"errors"
	"net/http"
	"time"

	"github.com/karanba/karanba-app/backend/database"
)

// Dashboard: GET /api/admin/dashboard → statistik menu, jumlah pesanan per status, pendapatan bulan ini,
// menu yang perlu perhatian, pesanan terbaru.
func (a *App) Dashboard(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	stats, err := a.Menu.Stats(ctx)
	if err != nil {
		a.serverError(w, err)
		return
	}
	items, err := a.Menu.List(ctx, database.MenuFilter{})
	if err != nil {
		a.serverError(w, err)
		return
	}
	attention := []map[string]any{}
	for _, it := range items {
		if !isBoxPiece(it.CategorySlug) && it.PhotoID == 0 && it.PhotoPath == "" { // isi box per item tidak memakai foto
			attention = append(attention, map[string]any{"id": it.ID, "name": it.Name, "why": "Belum ada foto"})
		} else if it.Price == 0 {
			attention = append(attention, map[string]any{"id": it.ID, "name": it.Name, "why": "Harga belum diisi"})
		}
	}
	// shortcut: hitungan diambil dari 500 pesanan terakhir; ganti dengan query COUNT/SUM bila pesanan sudah ribuan.
	orders, err := a.Orders.Recent(ctx, 500)
	if err != nil {
		a.serverError(w, err)
		return
	}
	byStatus := map[string]int{}
	for _, s := range database.OrderStatuses {
		byStatus[s] = 0
	}
	now := time.Now()
	monthStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	revenue := 0
	for _, o := range orders {
		byStatus[o.Status]++
		if o.Status != "batal" && o.Status != "diterima" && !o.CreatedAt.Before(monthStart) { // dihitung setelah dibayar
			revenue += o.Total
		}
	}
	recent := orders[:min(5, len(orders))]
	if recent == nil {
		recent = []database.Order{}
	}
	writeJSON(w, http.StatusOK, map[string]any{"stats": stats, "orderStats": byStatus, "revenueMonth": revenue,
		"attention": attention, "orders": recent})
}

// OrderList: GET /api/admin/orders → 100 pesanan terakhir.
func (a *App) OrderList(w http.ResponseWriter, r *http.Request) {
	orders, err := a.Orders.Recent(r.Context(), 100)
	if err != nil {
		a.serverError(w, err)
		return
	}
	if orders == nil {
		orders = []database.Order{}
	}
	writeJSON(w, http.StatusOK, orders)
}

// OrderStatus: PATCH /api/admin/orders/{id}/status {"status":"dibayar"}.
// Status apa pun yang sah boleh dipilih, agar admin bisa membetulkan salah klik.
func (a *App) OrderStatus(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(r)
	if !ok {
		apiError(w, http.StatusNotFound, "Pesanan tidak ditemukan.")
		return
	}
	var req struct {
		Status string `json:"status"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	if !database.ValidOrderStatus(req.Status) {
		apiFieldErrors(w, map[string]string{"status": "Status tidak dikenal."})
		return
	}
	err := a.Orders.SetStatus(r.Context(), id, req.Status)
	if errors.Is(err, database.ErrNotFound) {
		apiError(w, http.StatusNotFound, "Pesanan tidak ditemukan.")
		return
	} else if err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": req.Status})
}
