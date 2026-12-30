package controller

import (
	"net/http"

	"github.com/karanba/karanba-app/backend/database"
)

// Dashboard: GET /api/admin/dashboard → statistik, menu yang perlu perhatian, pesanan terbaru.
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
		if it.PhotoID == 0 && it.PhotoPath == "" {
			attention = append(attention, map[string]any{"id": it.ID, "name": it.Name, "why": "Belum ada foto"})
		} else if it.Price == 0 {
			attention = append(attention, map[string]any{"id": it.ID, "name": it.Name, "why": "Harga belum diisi"})
		}
	}
	orders, err := a.Orders.Recent(ctx, 5)
	if err != nil {
		a.serverError(w, err)
		return
	}
	if orders == nil {
		orders = []database.Order{}
	}
	writeJSON(w, http.StatusOK, map[string]any{"stats": stats, "attention": attention, "orders": orders})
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
