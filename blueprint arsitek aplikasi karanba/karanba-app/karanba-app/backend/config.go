package main

import (
	"errors"
	"os"
	"strconv"
	"time"
)

type Config struct {
	Env            string        // "development" | "production"
	Addr           string        // alamat listen, mis. ":8080"
	DatabaseURL    string        // postgres://user:pass@host:5432/db?sslmode=disable
	UseMemoryDB    bool          // true = tanpa PostgreSQL (demo, data hilang saat berhenti); ditolak di production
	UploadDir      string        // folder foto (disajikan di /Foto/)
	WANumber       string        // nomor WhatsApp tujuan pesanan, mis. 6289613042484
	CookieSecure   bool          // true jika dilayani lewat HTTPS
	SessionTTL     time.Duration // masa berlaku sesi admin
	MaxUploadBytes int64         // batas ukuran upload per request
	AdminEmail     string        // akun admin pertama (dibuat jika belum ada admin)
	AdminPassword  string
}

func LoadConfig() (Config, error) {
	c := Config{
		Env:            get("APP_ENV", "development"),
		Addr:           get("ADDR", ":8080"),
		DatabaseURL:    os.Getenv("DATABASE_URL"),
		UseMemoryDB:    getBool("USE_MEMORY_DB", false),
		UploadDir:      get("UPLOAD_DIR", "./uploads"),
		WANumber:       get("WA_NUMBER", "6289613042484"),
		CookieSecure:   getBool("COOKIE_SECURE", false),
		SessionTTL:     time.Duration(getInt("SESSION_HOURS", 12)) * time.Hour,
		MaxUploadBytes: int64(getInt("MAX_UPLOAD_MB", 10)) << 20,
		AdminEmail:     os.Getenv("ADMIN_EMAIL"),
		AdminPassword:  os.Getenv("ADMIN_PASSWORD"),
	}
	if c.Env == "production" {
		if c.UseMemoryDB {
			return c, errors.New("USE_MEMORY_DB tidak boleh dipakai saat APP_ENV=production")
		}
		if !c.CookieSecure {
			return c, errors.New("COOKIE_SECURE harus true saat APP_ENV=production")
		}
	}
	if !c.UseMemoryDB && c.DatabaseURL == "" {
		return c, errors.New("DATABASE_URL belum diisi (lihat .env.example), atau set USE_MEMORY_DB=true untuk demo")
	}
	return c, nil
}

func get(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func getInt(k string, def int) int {
	if v, err := strconv.Atoi(os.Getenv(k)); err == nil && v > 0 {
		return v
	}
	return def
}

func getBool(k string, def bool) bool {
	if v, err := strconv.ParseBool(os.Getenv(k)); err == nil {
		return v
	}
	return def
}
