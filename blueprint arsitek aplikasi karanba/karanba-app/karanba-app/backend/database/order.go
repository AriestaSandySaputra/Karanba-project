package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"time"
)

// OrderLine adalah satu baris pesanan (salinan harga saat pesan dibuat).
type OrderLine struct {
	ID    int64  `json:"id"`
	Name  string `json:"name"`
	Price int    `json:"price"`
	Qty   int    `json:"qty"`
}

type Order struct {
	ID        int64       `json:"id"`
	Name      string      `json:"name"`
	Phone     string      `json:"phone"`
	Note      string      `json:"note"`
	Items     []OrderLine `json:"items"`
	Total     int         `json:"total"`
	Status    string      `json:"status"`
	CreatedAt time.Time   `json:"createdAt"`
}

type OrderStore struct{ db *sql.DB }

func NewOrderStore(db *sql.DB) *OrderStore { return &OrderStore{db} }

func (s *OrderStore) Create(ctx context.Context, o Order) (int64, error) {
	items, _ := json.Marshal(o.Items)
	var id int64
	err := s.db.QueryRowContext(ctx, `INSERT INTO orders (customer_name, phone, note, items, total) VALUES ($1, $2, $3, $4::jsonb, $5) RETURNING id`,
		o.Name, o.Phone, o.Note, string(items), o.Total).Scan(&id)
	return id, err
}

func (s *OrderStore) Recent(ctx context.Context, limit int) ([]Order, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, customer_name, phone, note, items, total, status, created_at FROM orders ORDER BY created_at DESC, id DESC LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Order
	for rows.Next() {
		var o Order
		var items []byte
		if err := rows.Scan(&o.ID, &o.Name, &o.Phone, &o.Note, &items, &o.Total, &o.Status, &o.CreatedAt); err != nil {
			return nil, err
		}
		_ = json.Unmarshal(items, &o.Items)
		out = append(out, o)
	}
	return out, rows.Err()
}
