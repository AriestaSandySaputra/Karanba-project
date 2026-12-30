package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"time"
)

// Status pesanan, berurutan sesuai alur di desain mobile order; "batal" di luar alur.
var OrderStatuses = []string{"diterima", "dibayar", "disiapkan", "dikirim", "selesai", "batal"}

func ValidOrderStatus(s string) bool {
	for _, v := range OrderStatuses {
		if v == s {
			return true
		}
	}
	return false
}

// OrderLine adalah satu baris pesanan (salinan harga saat pesan dibuat).
// Kind: "snack" (Snack Box custom) atau "lunch"; Detail: isi box, mis. "Big Box: Lemper Ayam, Pastel, Air Mineral".
type OrderLine struct {
	ID     int64  `json:"id"`
	Name   string `json:"name"`
	Price  int    `json:"price"`
	Qty    int    `json:"qty"`
	Kind   string `json:"kind,omitempty"`
	Detail string `json:"detail,omitempty"`
}

type Order struct {
	ID            int64       `json:"id"`
	Name          string      `json:"name"`
	Phone         string      `json:"phone"`
	Note          string      `json:"note"`
	Items         []OrderLine `json:"items"`
	Total         int         `json:"total"` // subtotal menu + ongkir
	Status        string      `json:"status"`
	EventAt       *time.Time  `json:"eventAt"` // jadwal tiba; nil = belum diisi
	Address       string      `json:"address"`
	AddressNote   string      `json:"addressNote"`
	Courier       string      `json:"courier"`
	DistanceKm    float64     `json:"distanceKm"`
	ShippingFee   int         `json:"shippingFee"`
	PaymentMethod string      `json:"paymentMethod"`
	CreatedAt     time.Time   `json:"createdAt"`
}

type OrderStore struct{ db *sql.DB }

func NewOrderStore(db *sql.DB) *OrderStore { return &OrderStore{db} }

func (s *OrderStore) Create(ctx context.Context, o Order) (int64, error) {
	items, _ := json.Marshal(o.Items)
	var id int64
	err := s.db.QueryRowContext(ctx, `INSERT INTO orders (customer_name, phone, note, items, total, event_at, address, address_note, courier, distance_km, shipping_fee, payment_method)
		VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
		o.Name, o.Phone, o.Note, string(items), o.Total, o.EventAt, o.Address, o.AddressNote, o.Courier, o.DistanceKm, o.ShippingFee, o.PaymentMethod).Scan(&id)
	return id, err
}

func (s *OrderStore) Recent(ctx context.Context, limit int) ([]Order, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, customer_name, phone, note, items, total, status, event_at, address, address_note, courier, distance_km, shipping_fee, payment_method, created_at
		FROM orders ORDER BY created_at DESC, id DESC LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Order
	for rows.Next() {
		var o Order
		var items []byte
		var eventAt sql.NullTime
		if err := rows.Scan(&o.ID, &o.Name, &o.Phone, &o.Note, &items, &o.Total, &o.Status, &eventAt, &o.Address, &o.AddressNote,
			&o.Courier, &o.DistanceKm, &o.ShippingFee, &o.PaymentMethod, &o.CreatedAt); err != nil {
			return nil, err
		}
		if eventAt.Valid {
			o.EventAt = &eventAt.Time
		}
		_ = json.Unmarshal(items, &o.Items)
		out = append(out, o)
	}
	return out, rows.Err()
}

func (s *OrderStore) SetStatus(ctx context.Context, id int64, status string) error {
	return affected(s.db.ExecContext(ctx, `UPDATE orders SET status = $2, updated_at = now() WHERE id = $1`, id, status))
}
