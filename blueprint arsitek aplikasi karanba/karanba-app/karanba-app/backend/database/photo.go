package database

import (
	"context"
	"database/sql"
)

type Photo struct {
	ID     int64
	Kind   string // "menu" | "logo"
	Path   string
	Width  int
	Height int
	Bytes  int
}

type PhotoStore struct{ db *sql.DB }

func NewPhotoStore(db *sql.DB) *PhotoStore { return &PhotoStore{db} }

func (s *PhotoStore) Create(ctx context.Context, p Photo) (int64, error) {
	var id int64
	err := s.db.QueryRowContext(ctx, `INSERT INTO photos (kind, path, width, height, bytes) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
		p.Kind, p.Path, p.Width, p.Height, p.Bytes).Scan(&id)
	return id, err
}

// TODO: List (galeri), Delete (hapus berkas + baris), Unused (foto tak terpakai).
