// Package memstore adalah penyimpanan di memori yang memenuhi antarmuka store di package controller.
// Dipakai untuk demo cepat tanpa PostgreSQL (USE_MEMORY_DB=true) dan untuk tes. Data hilang saat server berhenti.
package memstore

import (
	"context"
	"crypto/rand"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"strings"
	"sync"
	"time"

	"github.com/karanba/karanba-app/backend/database"
)

//go:embed seed.json
var seedJSON []byte

type state struct {
	mu        sync.Mutex
	cats      []database.Category
	items     []database.MenuItem
	customers []database.Customer
	photos    map[int64]database.Photo
	orders    []database.Order
	settings  map[string]string
	users     []database.User
	sessions  map[string]database.Session
	next      int64
}

func (s *state) id() int64 { s.next++; return s.next }

// Memory mengumpulkan semua store.
type Memory struct {
	Categories *categories
	Menu       *menu
	Customers  *customers
	Photos     *photos
	Orders     *orders
	Settings   *settings
	Users      *users
	Sessions   *sessions
}

// New membuat store kosong; seed=true mengisinya dengan menu & pelanggan Karanba.
func New(seed bool) *Memory {
	s := &state{photos: map[int64]database.Photo{}, settings: map[string]string{}, sessions: map[string]database.Session{}}
	if seed {
		var d struct {
			Categories []struct{ Slug, Title, Desc string }
			Items      []struct {
				Cat, Name, Img string
				Isi            []string
				Note           string
				Harga          int
				Satuan         string
			}
			Customers []struct {
				Name string
				Row  int
				Logo string
			}
		}
		if err := json.Unmarshal(seedJSON, &d); err != nil {
			panic(err)
		}
		catID := map[string]int{}
		for n, c := range d.Categories {
			catID[c.Slug] = n + 1
			s.cats = append(s.cats, database.Category{ID: n + 1, Slug: c.Slug, Title: c.Title, Description: c.Desc, Sort: n + 1})
		}
		sort := map[string]int{}
		for _, i := range d.Items {
			sort[i.Cat]++
			m := database.MenuItem{ID: s.id(), CategoryID: catID[i.Cat], Name: i.Name, Contents: i.Isi, Note: i.Note, Price: i.Harga,
				Unit: i.Satuan, Status: database.StatusAktif, Sort: sort[i.Cat], UpdatedAt: time.Now()}
			for _, c := range s.cats {
				if c.ID == m.CategoryID {
					m.CategorySlug, m.CategoryTitle = c.Slug, c.Title
				}
			}
			if i.Img != "" {
				pid := s.id()
				s.photos[pid] = database.Photo{ID: pid, Kind: "menu", Path: i.Img}
				m.PhotoID, m.PhotoPath = pid, i.Img
			}
			s.items = append(s.items, m)
		}
		for n, c := range d.Customers {
			pid := s.id()
			s.photos[pid] = database.Photo{ID: pid, Kind: "logo", Path: c.Logo}
			s.customers = append(s.customers, database.Customer{ID: s.id(), Name: c.Name, Row: c.Row, PhotoPath: c.Logo, Sort: n + 1})
		}
	}
	return &Memory{&categories{s}, &menu{s}, &customers{s}, &photos{s}, &orders{s}, &settings{s}, &users{s}, &sessions{s}}
}

/* ---- categories ---- */
type categories struct{ s *state }

func (c *categories) List(ctx context.Context) ([]database.Category, error) {
	c.s.mu.Lock()
	defer c.s.mu.Unlock()
	return append([]database.Category(nil), c.s.cats...), nil
}

/* ---- menu ---- */
type menu struct{ s *state }

func (m *menu) List(ctx context.Context, f database.MenuFilter) ([]database.MenuItem, error) {
	m.s.mu.Lock()
	defer m.s.mu.Unlock()
	q := strings.ToLower(f.Q)
	var out []database.MenuItem
	for _, cat := range m.s.cats { // urut kategori, lalu urutan item
		for _, it := range m.s.items {
			if it.CategoryID != cat.ID {
				continue
			}
			if (f.CategoryID != 0 && it.CategoryID != f.CategoryID) || (f.Status != "" && it.Status != f.Status) ||
				(f.PublicOnly && it.Status == database.StatusSembunyi) || (q != "" && !strings.Contains(strings.ToLower(it.Name), q)) {
				continue
			}
			out = append(out, it)
		}
	}
	return out, nil
}

func (m *menu) Get(ctx context.Context, id int64) (database.MenuItem, error) {
	m.s.mu.Lock()
	defer m.s.mu.Unlock()
	for _, it := range m.s.items {
		if it.ID == id {
			return it, nil
		}
	}
	return database.MenuItem{}, database.ErrNotFound
}

func (m *menu) apply(it *database.MenuItem, in database.MenuInput) {
	it.CategoryID, it.Name, it.Contents, it.Note = in.CategoryID, in.Name, in.Contents, in.Note
	it.Price, it.Unit, it.PriceFrom, it.Status, it.UpdatedAt = in.Price, in.Unit, in.PriceFrom, in.Status, time.Now()
	for _, c := range m.s.cats {
		if c.ID == in.CategoryID {
			it.CategorySlug, it.CategoryTitle = c.Slug, c.Title
		}
	}
	if in.PhotoID > 0 {
		it.PhotoID, it.PhotoPath = in.PhotoID, m.s.photos[in.PhotoID].Path
	}
}

func (m *menu) Create(ctx context.Context, in database.MenuInput) (int64, error) {
	m.s.mu.Lock()
	defer m.s.mu.Unlock()
	it := database.MenuItem{ID: m.s.id()}
	m.apply(&it, in)
	for _, o := range m.s.items {
		if o.CategoryID == it.CategoryID && o.Sort >= it.Sort {
			it.Sort = o.Sort + 1
		}
	}
	m.s.items = append(m.s.items, it)
	return it.ID, nil
}

func (m *menu) Update(ctx context.Context, id int64, in database.MenuInput) error {
	m.s.mu.Lock()
	defer m.s.mu.Unlock()
	for n := range m.s.items {
		if m.s.items[n].ID == id {
			m.apply(&m.s.items[n], in)
			return nil
		}
	}
	return database.ErrNotFound
}

func (m *menu) SetStatus(ctx context.Context, id int64, status string) error {
	m.s.mu.Lock()
	defer m.s.mu.Unlock()
	for n := range m.s.items {
		if m.s.items[n].ID == id {
			m.s.items[n].Status = status
			return nil
		}
	}
	return database.ErrNotFound
}

func (m *menu) Delete(ctx context.Context, id int64) error {
	m.s.mu.Lock()
	defer m.s.mu.Unlock()
	for n := range m.s.items {
		if m.s.items[n].ID == id {
			m.s.items = append(m.s.items[:n], m.s.items[n+1:]...)
			return nil
		}
	}
	return database.ErrNotFound
}

func (m *menu) Stats(ctx context.Context) (database.MenuStats, error) {
	m.s.mu.Lock()
	defer m.s.mu.Unlock()
	st := database.MenuStats{Total: len(m.s.items)}
	for _, it := range m.s.items {
		switch it.Status {
		case database.StatusAktif:
			st.Aktif++
		case database.StatusHabis:
			st.Habis++
		}
		if it.PhotoID == 0 {
			st.NoPhoto++
		}
	}
	return st, nil
}

/* ---- customers ---- */
type customers struct{ s *state }

func (c *customers) List(ctx context.Context) ([]database.Customer, error) {
	c.s.mu.Lock()
	defer c.s.mu.Unlock()
	var out []database.Customer
	for row := 1; row <= 2; row++ {
		for _, x := range c.s.customers {
			if x.Row == row {
				out = append(out, x)
			}
		}
	}
	return out, nil
}

func (c *customers) Create(ctx context.Context, name string, row int, photoID int64) (int64, error) {
	c.s.mu.Lock()
	defer c.s.mu.Unlock()
	x := database.Customer{ID: c.s.id(), Name: name, Row: row, PhotoPath: c.s.photos[photoID].Path, Sort: len(c.s.customers) + 1}
	c.s.customers = append(c.s.customers, x)
	return x.ID, nil
}

func (c *customers) Delete(ctx context.Context, id int64) error {
	c.s.mu.Lock()
	defer c.s.mu.Unlock()
	for n := range c.s.customers {
		if c.s.customers[n].ID == id {
			c.s.customers = append(c.s.customers[:n], c.s.customers[n+1:]...)
			return nil
		}
	}
	return database.ErrNotFound
}

/* ---- photos ---- */
type photos struct{ s *state }

func (p *photos) Create(ctx context.Context, ph database.Photo) (int64, error) {
	p.s.mu.Lock()
	defer p.s.mu.Unlock()
	ph.ID = p.s.id()
	p.s.photos[ph.ID] = ph
	return ph.ID, nil
}

/* ---- orders ---- */
type orders struct{ s *state }

func (o *orders) Create(ctx context.Context, ord database.Order) (int64, error) {
	o.s.mu.Lock()
	defer o.s.mu.Unlock()
	ord.ID, ord.Status, ord.CreatedAt = o.s.id(), database.OrderStatuses[0], time.Now()
	o.s.orders = append([]database.Order{ord}, o.s.orders...)
	return ord.ID, nil
}

func (o *orders) SetStatus(ctx context.Context, id int64, status string) error {
	o.s.mu.Lock()
	defer o.s.mu.Unlock()
	for n := range o.s.orders {
		if o.s.orders[n].ID == id {
			o.s.orders[n].Status = status
			return nil
		}
	}
	return database.ErrNotFound
}

func (o *orders) Recent(ctx context.Context, limit int) ([]database.Order, error) {
	o.s.mu.Lock()
	defer o.s.mu.Unlock()
	if limit > len(o.s.orders) {
		limit = len(o.s.orders)
	}
	return append([]database.Order(nil), o.s.orders[:limit]...), nil
}

/* ---- settings ---- */
type settings struct{ s *state }

func (t *settings) Get(ctx context.Context, key, def string) (string, error) {
	t.s.mu.Lock()
	defer t.s.mu.Unlock()
	if v, ok := t.s.settings[key]; ok {
		return v, nil
	}
	return def, nil
}

func (t *settings) Set(ctx context.Context, key, value string) error {
	t.s.mu.Lock()
	defer t.s.mu.Unlock()
	t.s.settings[key] = value
	return nil
}

/* ---- users & sessions ---- */
type users struct{ s *state }

func (u *users) ByEmail(ctx context.Context, email string) (database.User, error) {
	u.s.mu.Lock()
	defer u.s.mu.Unlock()
	for _, x := range u.s.users {
		if x.Email == strings.ToLower(strings.TrimSpace(email)) {
			return x, nil
		}
	}
	return database.User{}, database.ErrNotFound
}

func (u *users) Count(ctx context.Context) (int, error) {
	u.s.mu.Lock()
	defer u.s.mu.Unlock()
	return len(u.s.users), nil
}

func (u *users) Create(ctx context.Context, email, hash string) error {
	u.s.mu.Lock()
	defer u.s.mu.Unlock()
	u.s.users = append(u.s.users, database.User{ID: u.s.id(), Email: strings.ToLower(strings.TrimSpace(email)), PasswordHash: hash})
	return nil
}

type sessions struct{ s *state }

func (x *sessions) Create(ctx context.Context, userID int64, ttl time.Duration) (string, error) {
	x.s.mu.Lock()
	defer x.s.mu.Unlock()
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	token := hex.EncodeToString(b)
	email := ""
	for _, u := range x.s.users {
		if u.ID == userID {
			email = u.Email
		}
	}
	x.s.sessions[token] = database.Session{UserID: userID, Email: email, CSRF: "csrf-" + token[:16]}
	return token, nil
}

func (x *sessions) Lookup(ctx context.Context, token string) (database.Session, error) {
	x.s.mu.Lock()
	defer x.s.mu.Unlock()
	if s, ok := x.s.sessions[token]; ok {
		return s, nil
	}
	return database.Session{}, database.ErrNotFound
}

func (x *sessions) Delete(ctx context.Context, token string) error {
	x.s.mu.Lock()
	defer x.s.mu.Unlock()
	delete(x.s.sessions, token)
	return nil
}
