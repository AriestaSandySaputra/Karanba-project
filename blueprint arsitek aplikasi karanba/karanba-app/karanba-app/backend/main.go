// Command backend menjalankan website Karanba + dashboard admin.
//
//	go run ./backend
package main

import (
	"context"
	"database/sql"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/karanba/karanba-app/backend/controller"
	"github.com/karanba/karanba-app/backend/database"
	"github.com/karanba/karanba-app/backend/memstore"
	"github.com/karanba/karanba-app/backend/middleware"
	"github.com/karanba/karanba-app/backend/migrations"
	"github.com/karanba/karanba-app/backend/service"
	"github.com/karanba/karanba-app/web"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(log); err != nil {
		log.Error("berhenti", "err", err)
		os.Exit(1)
	}
}

// adminUsers dipakai untuk membuat admin pertama (dipenuhi PostgreSQL maupun memori).
type adminUsers interface {
	Count(ctx context.Context) (int, error)
	Create(ctx context.Context, email, hash string) error
}

func run(log *slog.Logger) error {
	cfg, err := LoadConfig()
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	app := &controller.App{
		Opt:        controller.Options{CookieSecure: cfg.CookieSecure, SessionTTL: cfg.SessionTTL, WANumber: cfg.WANumber},
		Log:        log,
		Pages:      web.Pages(),
		Images:     &service.Images{Dir: cfg.UploadDir, MaxBytes: cfg.MaxUploadBytes},
		LoginLimit: middleware.NewRateLimiter(8, 15*time.Minute),
		OrderLimit: middleware.NewRateLimiter(10, time.Hour),
	}

	var users adminUsers
	var purge func(context.Context) error
	if cfg.UseMemoryDB {
		log.Warn("MODE MEMORI: data tidak disimpan ke PostgreSQL dan hilang saat server berhenti")
		m := memstore.New(true)
		app.Categories, app.Menu, app.Customers, app.Photos = m.Categories, m.Menu, m.Customers, m.Photos
		app.Orders, app.Settings, app.Users, app.Sessions = m.Orders, m.Settings, m.Users, m.Sessions
		users = m.Users
	} else {
		var db *sql.DB
		if db, err = database.Open(ctx, cfg.DatabaseURL); err != nil {
			return err
		}
		defer db.Close()
		if err := database.Migrate(ctx, db, migrations.FS); err != nil {
			return err
		}
		sess := database.NewSessionStore(db)
		usr := database.NewUserStore(db)
		app.Categories, app.Menu = database.NewCategoryStore(db), database.NewMenuStore(db)
		app.Customers, app.Photos = database.NewCustomerStore(db), database.NewPhotoStore(db)
		app.Orders, app.Settings = database.NewOrderStore(db), database.NewSettingStore(db)
		app.Users, app.Sessions = usr, sess
		users, purge = usr, sess.PurgeExpired
	}

	if err := bootstrapAdmin(ctx, cfg, users, log); err != nil {
		return err
	}
	if err := os.MkdirAll(cfg.UploadDir, 0o755); err != nil {
		return err
	}
	if purge != nil {
		go purgeLoop(ctx, purge)
	}

	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           newRouter(app, web.Static(), cfg.UploadDir, cfg.MaxUploadBytes, cfg.CookieSecure, log),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       90 * time.Second,
	}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		srv.Shutdown(shutdown)
	}()

	log.Info("server berjalan", "addr", cfg.Addr, "env", cfg.Env)
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

// bootstrapAdmin membuat admin pertama dari ADMIN_EMAIL/ADMIN_PASSWORD jika belum ada admin.
func bootstrapAdmin(ctx context.Context, cfg Config, u adminUsers, log *slog.Logger) error {
	n, err := u.Count(ctx)
	if err != nil || n > 0 {
		return err
	}
	if cfg.AdminEmail == "" || len(cfg.AdminPassword) < 10 {
		log.Warn("belum ada admin: isi ADMIN_EMAIL dan ADMIN_PASSWORD (min. 10 karakter) lalu jalankan ulang")
		return nil
	}
	hash, err := service.HashPassword(cfg.AdminPassword)
	if err != nil {
		return err
	}
	log.Info("membuat admin pertama", "email", cfg.AdminEmail)
	return u.Create(ctx, cfg.AdminEmail, hash)
}

func purgeLoop(ctx context.Context, purge func(context.Context) error) {
	t := time.NewTicker(time.Hour)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			_ = purge(ctx)
		}
	}
}
