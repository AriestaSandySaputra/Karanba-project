package middleware

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"net/http"

	"github.com/karanba/karanba-app/backend/database"
)

const CookieName = "karanba_session"

// SessionLookup dipenuhi oleh database.SessionStore (dan versi memori untuk tes).
type SessionLookup interface {
	Lookup(ctx context.Context, token string) (database.Session, error)
}

type ctxKey struct{}

// Current mengembalikan sesi admin yang sedang login (nil jika tidak ada).
func Current(r *http.Request) *database.Session {
	s, _ := r.Context().Value(ctxKey{}).(*database.Session)
	return s
}

// Auth memastikan ada sesi valid.
//   - redirect=true  : untuk halaman HTML, arahkan ke /admin/login.
//   - redirect=false : untuk API JSON, balas 401 JSON; dan request yang mengubah data
//     (POST/PUT/PATCH/DELETE) wajib menyertakan header X-CSRF-Token yang cocok dengan sesi.
func Auth(sessions SessionLookup, redirect bool) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			deny := func(code int, msg string) {
				if redirect {
					http.Redirect(w, r, "/admin/login", http.StatusSeeOther)
					return
				}
				w.Header().Set("Content-Type", "application/json; charset=utf-8")
				w.WriteHeader(code)
				json.NewEncoder(w).Encode(map[string]string{"error": msg})
			}
			c, err := r.Cookie(CookieName)
			if err != nil || c.Value == "" {
				deny(http.StatusUnauthorized, "Silakan login terlebih dahulu.")
				return
			}
			s, err := sessions.Lookup(r.Context(), c.Value)
			if err != nil {
				deny(http.StatusUnauthorized, "Sesi berakhir. Silakan login ulang.")
				return
			}
			if !redirect {
				switch r.Method {
				case http.MethodGet, http.MethodHead, http.MethodOptions:
				default:
					if subtle.ConstantTimeCompare([]byte(r.Header.Get("X-CSRF-Token")), []byte(s.CSRF)) != 1 {
						deny(http.StatusForbidden, "Token keamanan tidak valid. Muat ulang halaman.")
						return
					}
				}
			}
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, &s)))
		})
	}
}
