package main

import (
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"strings"

	"github.com/karanba/karanba-app/backend/controller"
	mw "github.com/karanba/karanba-app/backend/middleware"
)

// newRouter memetakan URL → controller dan memasang middleware.
//
//	Publik : /  /order-menu  /static/*  /Foto/*  /api/public/*
//	Admin  : /admin/login (terbuka) · /admin/ dan /api/admin/* (wajib login)
func newRouter(app *controller.App, static fs.FS, uploadDir string, maxUpload int64, secure bool, log *slog.Logger) http.Handler {
	mux := http.NewServeMux()

	// --- Halaman publik ---
	mux.HandleFunc("GET /{$}", app.OrderPage)         // main_page.html sudah dihapus; halaman pesan jadi halaman utama
	mux.HandleFunc("GET /order-menu", app.OrderPage)  // web/order-menu.html (Tailwind v4: static/app-menuorder.css)
	mux.HandleFunc("GET /static/data.js", app.DataJS) // dinamis dari database; lebih spesifik dari /static/
	mux.Handle("GET /static/", http.StripPrefix("/static/", cache(http.FileServerFS(static))))
	mux.Handle("GET /Foto/", http.StripPrefix("/Foto/", cacheDay(http.FileServer(noListing{http.Dir(uploadDir)}))))
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) })

	// --- API publik ---
	mux.HandleFunc("GET /api/public/menu", app.APIMenu)
	mux.HandleFunc("POST /api/public/orders", app.CreateOrder)

	// --- Admin: login (terbuka) ---
	mux.HandleFunc("GET /admin/login", app.LoginPage)
	mux.HandleFunc("POST /api/admin/login", app.Login)

	// --- Admin: wajib login ---
	page := mw.Auth(app.Sessions, true) // halaman: redirect ke login
	api := mw.Auth(app.Sessions, false) // API: 401 JSON + token CSRF untuk POST/PUT/PATCH/DELETE
	mux.Handle("GET /admin/{$}", page(http.HandlerFunc(app.DashboardPage)))
	handle := func(pattern string, h http.HandlerFunc) { mux.Handle(pattern, api(h)) }
	handle("POST /api/admin/logout", app.Logout)
	handle("GET /api/admin/me", app.Me)
	handle("GET /api/admin/dashboard", app.Dashboard)
	handle("GET /api/admin/orders", app.OrderList)
	handle("PATCH /api/admin/orders/{id}/status", app.OrderStatus)
	handle("GET /api/admin/box-types", app.BoxTypeGet)
	handle("PUT /api/admin/box-types", app.BoxTypeSave)
	handle("POST /api/admin/box-types/photo", app.BoxTypePhoto)
	handle("GET /api/admin/couriers", app.CourierGet)
	handle("PUT /api/admin/couriers", app.CourierSave)
	handle("GET /api/admin/menu", app.MenuList)
	handle("POST /api/admin/menu", app.MenuCreate)
	handle("GET /api/admin/menu/{id}", app.MenuGet)
	handle("POST /api/admin/menu/{id}", app.MenuUpdate)
	handle("PATCH /api/admin/menu/{id}/status", app.MenuStatus)
	handle("DELETE /api/admin/menu/{id}", app.MenuDelete)
	handle("GET /api/admin/customers", app.CustomerList)
	handle("POST /api/admin/customers", app.CustomerCreate)
	handle("DELETE /api/admin/customers/{id}", app.CustomerDelete)
	handle("GET /api/admin/settings", app.SettingGet)
	handle("PUT /api/admin/settings", app.SettingSave)

	return mw.Chain(mux,
		mw.Recover(log),
		mw.Logger(log),
		mw.SecurityHeaders(secure),
		mw.LimitBody(maxUpload+1<<20),
		mw.SameOrigin,
	)
}

func cache(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "fonts/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "no-cache") // JS/CSS tanpa nama ber-hash: browser wajib cek ulang, supaya perubahan langsung terlihat setelah restart
		}
		h.ServeHTTP(w, r)
	})
}

func cacheDay(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=86400")
		h.ServeHTTP(w, r)
	})
}

// noListing mencegah daftar isi folder tampil di browser.
type noListing struct{ fs http.FileSystem }

func (n noListing) Open(name string) (http.File, error) {
	f, err := n.fs.Open(name)
	if err != nil {
		return nil, err
	}
	if st, err := f.Stat(); err != nil || st.IsDir() {
		f.Close()
		return nil, os.ErrNotExist
	}
	return f, nil
}
