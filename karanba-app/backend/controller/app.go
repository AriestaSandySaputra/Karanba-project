// Package controller berisi handler HTTP. Handler membaca request, memanggil database (model),
// lalu membalas JSON atau menyajikan halaman HTML dari web/.
package controller

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"log/slog"
	"net/http"
	"time"

	"github.com/karanba/karanba-app/backend/database"
	"github.com/karanba/karanba-app/backend/middleware"
	"github.com/karanba/karanba-app/backend/service"
)

// Antarmuka store: dipenuhi oleh paket database (PostgreSQL) dan memstore (memori, untuk demo/tes).
type (
	CategoryStore interface {
		List(ctx context.Context) ([]database.Category, error)
	}
	MenuStore interface {
		List(ctx context.Context, f database.MenuFilter) ([]database.MenuItem, error)
		Get(ctx context.Context, id int64) (database.MenuItem, error)
		Create(ctx context.Context, in database.MenuInput) (int64, error)
		Update(ctx context.Context, id int64, in database.MenuInput) error
		SetStatus(ctx context.Context, id int64, status string) error
		Delete(ctx context.Context, id int64) error
		Stats(ctx context.Context) (database.MenuStats, error)
	}
	CustomerStore interface {
		List(ctx context.Context) ([]database.Customer, error)
		Create(ctx context.Context, name string, row int, photoID int64) (int64, error)
		Delete(ctx context.Context, id int64) error
	}
	PhotoStore interface {
		Create(ctx context.Context, p database.Photo) (int64, error)
	}
	OrderStore interface {
		Create(ctx context.Context, o database.Order) (int64, error)
		Recent(ctx context.Context, limit int) ([]database.Order, error)
		SetStatus(ctx context.Context, id int64, status string) error
	}
	SettingStore interface {
		Get(ctx context.Context, key, def string) (string, error)
		Set(ctx context.Context, key, value string) error
	}
	UserStore interface {
		ByEmail(ctx context.Context, email string) (database.User, error)
	}
	SessionStore interface {
		Create(ctx context.Context, userID int64, ttl time.Duration) (string, error)
		Lookup(ctx context.Context, token string) (database.Session, error)
		Delete(ctx context.Context, token string) error
	}
)

// Options adalah konfigurasi yang dibutuhkan controller.
type Options struct {
	CookieSecure bool
	SessionTTL   time.Duration
	WANumber     string // nomor WhatsApp tujuan pesanan, format 628xxxx
}

// App menyimpan dependensi bersama semua controller.
type App struct {
	Opt        Options
	Log        *slog.Logger
	Pages      fs.FS // folder web/ (berkas .html)
	Categories CategoryStore
	Menu       MenuStore
	Customers  CustomerStore
	Photos     PhotoStore
	Orders     OrderStore
	Settings   SettingStore
	Users      UserStore
	Sessions   SessionStore
	Images     *service.Images
	LoginLimit *middleware.RateLimiter // batas percobaan login per IP
	OrderLimit *middleware.RateLimiter // batas pembuatan pesanan per IP
}

// ---- helper umum ----

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func apiError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// apiFieldErrors membalas 422 dengan pesan per field.
func apiFieldErrors(w http.ResponseWriter, errs map[string]string) {
	writeJSON(w, http.StatusUnprocessableEntity, map[string]any{"error": "Data belum valid.", "fields": errs})
}

// readJSON membaca body JSON (maks 1 MB) dan menolak field yang tidak dikenal.
func readJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil && !errors.Is(err, io.EOF) {
		apiError(w, http.StatusBadRequest, "Format data tidak valid.")
		return false
	}
	return true
}

func (a *App) serverError(w http.ResponseWriter, err error) {
	a.Log.Error("server error", "err", err)
	apiError(w, http.StatusInternalServerError, "Terjadi kesalahan pada server.")
}

// servePage menyajikan satu berkas HTML dari folder web/.
func (a *App) servePage(w http.ResponseWriter, name string) {
	b, err := fs.ReadFile(a.Pages, name)
	if err != nil {
		http.NotFound(w, nil)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Write(b)
}

// Halaman HTML (View statis).
// OrderPage: order-menu.html memakai atribut style="" dinamis dan Google Fonts, jadi CSP-nya dilonggarkan khusus halaman ini.
func (a *App) OrderPage(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "+
		"img-src 'self' data: blob:; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'")
	a.servePage(w, "order-menu.html")
}
func (a *App) LoginPage(w http.ResponseWriter, r *http.Request) { a.servePage(w, "login-admin.html") }
func (a *App) DashboardPage(w http.ResponseWriter, r *http.Request) {
	a.servePage(w, "dashboard-admin.html")
}
