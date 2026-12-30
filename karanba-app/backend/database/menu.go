package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"strings"
	"time"
)

type Category struct {
	ID          int    `json:"id"`
	Slug        string `json:"slug"`
	Title       string `json:"title"`
	Description string `json:"description"`
	Sort        int    `json:"sort"`
}

type CategoryStore struct{ db *sql.DB }

func NewCategoryStore(db *sql.DB) *CategoryStore { return &CategoryStore{db} }

func (s *CategoryStore) List(ctx context.Context) ([]Category, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, slug, title, description, sort FROM categories ORDER BY sort, id`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Category
	for rows.Next() {
		var c Category
		if err := rows.Scan(&c.ID, &c.Slug, &c.Title, &c.Description, &c.Sort); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

const (
	StatusAktif    = "aktif"
	StatusHabis    = "habis"
	StatusSembunyi = "sembunyi"
)

func ValidStatus(s string) bool {
	return s == StatusAktif || s == StatusHabis || s == StatusSembunyi
}

type MenuItem struct {
	ID            int64     `json:"id"`
	CategoryID    int       `json:"categoryId"`
	CategorySlug  string    `json:"categorySlug"`
	CategoryTitle string    `json:"categoryTitle"`
	Name          string    `json:"name"`
	Contents      []string  `json:"contents"`
	Note          string    `json:"note"`
	Price         int       `json:"price"`
	Unit          string    `json:"unit"`
	PriceFrom     bool      `json:"priceFrom"`
	Status        string    `json:"status"`
	PhotoID       int64     `json:"photoId"`
	PhotoPath     string    `json:"photoPath"`
	Sort          int       `json:"sort"`
	UpdatedAt     time.Time `json:"updatedAt"`
}

// MenuInput adalah data dari form admin.
type MenuInput struct {
	CategoryID int
	Name       string
	Contents   []string
	Note       string
	Price      int
	Unit       string
	PriceFrom  bool
	Status     string
	PhotoID    int64 // 0 = jangan ubah foto
}

// Normalize merapikan input sebelum divalidasi.
func (in *MenuInput) Normalize() {
	in.Name = strings.TrimSpace(in.Name)
	in.Note = strings.TrimSpace(in.Note)
	in.Unit = strings.TrimSpace(in.Unit)
	if in.Unit == "" {
		in.Unit = "/box"
	}
	if in.Status == "" {
		in.Status = StatusAktif
	}
	clean := make([]string, 0, len(in.Contents))
	for _, c := range in.Contents {
		if c = strings.TrimSpace(c); c != "" && len(clean) < 20 {
			clean = append(clean, c)
		}
	}
	in.Contents = clean
}

// Validate mengembalikan pesan error per field (kosong = valid).
func (in *MenuInput) Validate() map[string]string {
	errs := map[string]string{}
	if in.Name == "" {
		errs["name"] = "Nama menu wajib diisi."
	} else if len([]rune(in.Name)) > 60 {
		errs["name"] = "Nama menu maksimal 60 karakter."
	}
	if in.CategoryID <= 0 {
		errs["category"] = "Pilih kategori."
	}
	if in.Price < 0 || in.Price > 100_000_000 {
		errs["price"] = "Harga tidak valid."
	}
	if len([]rune(in.Note)) > 120 {
		errs["note"] = "Catatan maksimal 120 karakter."
	}
	if len([]rune(in.Unit)) > 20 {
		errs["unit"] = "Satuan maksimal 20 karakter."
	}
	for _, c := range in.Contents {
		if len([]rune(c)) > 60 {
			errs["contents"] = "Tiap isi menu maksimal 60 karakter."
			break
		}
	}
	if !ValidStatus(in.Status) {
		errs["status"] = "Status tidak valid."
	}
	return errs
}

type MenuFilter struct {
	CategoryID int
	Status     string
	Q          string
	PublicOnly bool // sembunyikan status "sembunyi"
}

type MenuStore struct{ db *sql.DB }

func NewMenuStore(db *sql.DB) *MenuStore { return &MenuStore{db} }

const menuSelect = `
SELECT m.id, m.category_id, c.slug, c.title, m.name, m.contents, m.note, m.price, m.unit,
       m.price_from, m.status, COALESCE(m.photo_id, 0), COALESCE(p.path, ''), m.sort, m.updated_at
FROM menu_items m
JOIN categories c ON c.id = m.category_id
LEFT JOIN photos p ON p.id = m.photo_id`

func scanMenu(sc scanner) (MenuItem, error) {
	var m MenuItem
	var contents []byte
	err := sc.Scan(&m.ID, &m.CategoryID, &m.CategorySlug, &m.CategoryTitle, &m.Name, &contents, &m.Note,
		&m.Price, &m.Unit, &m.PriceFrom, &m.Status, &m.PhotoID, &m.PhotoPath, &m.Sort, &m.UpdatedAt)
	if err != nil {
		return m, err
	}
	if err := json.Unmarshal(contents, &m.Contents); err != nil {
		m.Contents = nil
	}
	return m, nil
}

func (s *MenuStore) List(ctx context.Context, f MenuFilter) ([]MenuItem, error) {
	rows, err := s.db.QueryContext(ctx, menuSelect+`
WHERE ($1::int = 0 OR m.category_id = $1::int)
  AND ($2::text = '' OR m.status = $2::text)
  AND (NOT $3::boolean OR m.status <> 'sembunyi')
  AND ($4::text = '' OR m.name ILIKE '%' || $4::text || '%')
ORDER BY c.sort, m.sort, m.id`, f.CategoryID, f.Status, f.PublicOnly, f.Q)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []MenuItem
	for rows.Next() {
		m, err := scanMenu(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

func (s *MenuStore) Get(ctx context.Context, id int64) (MenuItem, error) {
	m, err := scanMenu(s.db.QueryRowContext(ctx, menuSelect+` WHERE m.id = $1`, id))
	return m, notFound(err)
}

func (s *MenuStore) Create(ctx context.Context, in MenuInput) (int64, error) {
	contents, _ := json.Marshal(in.Contents)
	var photo sql.NullInt64
	if in.PhotoID > 0 {
		photo = sql.NullInt64{Int64: in.PhotoID, Valid: true}
	}
	var id int64
	err := s.db.QueryRowContext(ctx, `
INSERT INTO menu_items (category_id, name, contents, note, price, unit, price_from, status, photo_id, sort)
VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $8, $9,
        (SELECT COALESCE(MAX(sort), 0) + 1 FROM menu_items WHERE category_id = $1))
RETURNING id`, in.CategoryID, in.Name, string(contents), in.Note, in.Price, in.Unit, in.PriceFrom, in.Status, photo).Scan(&id)
	return id, err
}

func (s *MenuStore) Update(ctx context.Context, id int64, in MenuInput) error {
	contents, _ := json.Marshal(in.Contents)
	var photo sql.NullInt64
	if in.PhotoID > 0 {
		photo = sql.NullInt64{Int64: in.PhotoID, Valid: true}
	}
	res, err := s.db.ExecContext(ctx, `
UPDATE menu_items SET category_id = $2, name = $3, contents = $4::jsonb, note = $5, price = $6, unit = $7,
       price_from = $8, status = $9, photo_id = COALESCE($10, photo_id), updated_at = now()
WHERE id = $1`, id, in.CategoryID, in.Name, string(contents), in.Note, in.Price, in.Unit, in.PriceFrom, in.Status, photo)
	return affected(res, err)
}

func (s *MenuStore) SetStatus(ctx context.Context, id int64, status string) error {
	res, err := s.db.ExecContext(ctx, `UPDATE menu_items SET status = $2, updated_at = now() WHERE id = $1`, id, status)
	return affected(res, err)
}

func (s *MenuStore) Delete(ctx context.Context, id int64) error {
	res, err := s.db.ExecContext(ctx, `DELETE FROM menu_items WHERE id = $1`, id)
	return affected(res, err)
}

type MenuStats struct {
	Total   int `json:"total"`
	Aktif   int `json:"aktif"`
	Habis   int `json:"habis"`
	NoPhoto int `json:"noPhoto"`
}

func (s *MenuStore) Stats(ctx context.Context) (MenuStats, error) {
	var st MenuStats
	err := s.db.QueryRowContext(ctx, `
SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'aktif'), COUNT(*) FILTER (WHERE status = 'habis'),
       COUNT(*) FILTER (WHERE photo_id IS NULL) FROM menu_items`).Scan(&st.Total, &st.Aktif, &st.Habis, &st.NoPhoto)
	return st, err
}
