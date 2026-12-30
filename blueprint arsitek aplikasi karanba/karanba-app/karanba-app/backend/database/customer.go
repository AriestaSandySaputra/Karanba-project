package database

import (
	"context"
	"database/sql"
)

type Customer struct {
	ID        int64  `json:"id"`
	Name      string `json:"name"`
	Row       int    `json:"row"`
	PhotoPath string `json:"photoPath"`
	Sort      int    `json:"sort"`
}

type CustomerStore struct{ db *sql.DB }

func NewCustomerStore(db *sql.DB) *CustomerStore { return &CustomerStore{db} }

func (s *CustomerStore) List(ctx context.Context) ([]Customer, error) {
	rows, err := s.db.QueryContext(ctx, `
SELECT c.id, c.name, c.row_no, COALESCE(p.path, ''), c.sort
FROM customers c LEFT JOIN photos p ON p.id = c.photo_id
ORDER BY c.row_no, c.sort, c.id`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Customer
	for rows.Next() {
		var c Customer
		if err := rows.Scan(&c.ID, &c.Name, &c.Row, &c.PhotoPath, &c.Sort); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (s *CustomerStore) Create(ctx context.Context, name string, row int, photoID int64) (int64, error) {
	var photo sql.NullInt64
	if photoID > 0 {
		photo = sql.NullInt64{Int64: photoID, Valid: true}
	}
	var id int64
	err := s.db.QueryRowContext(ctx, `
INSERT INTO customers (name, row_no, photo_id, sort)
VALUES ($1, $2, $3, (SELECT COALESCE(MAX(sort), 0) + 1 FROM customers WHERE row_no = $2))
RETURNING id`, name, row, photo).Scan(&id)
	return id, err
}

func (s *CustomerStore) Delete(ctx context.Context, id int64) error {
	res, err := s.db.ExecContext(ctx, `DELETE FROM customers WHERE id = $1`, id)
	return affected(res, err)
}

// TODO: Update dan Move (ubah urutan).
