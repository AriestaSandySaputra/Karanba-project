package controller

import (
	"net"
	"net/http"
	"strings"

	"github.com/karanba/karanba-app/backend/middleware"
	"github.com/karanba/karanba-app/backend/service"
)

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// Login: POST /api/admin/login {email,password}. Berhasil → cookie sesi HttpOnly.
func (a *App) Login(w http.ResponseWriter, r *http.Request) {
	// Di belakang reverse proxy, RemoteAddr berisi IP proxy; teruskan IP asli lewat proxy dan sesuaikan di sini.
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	if !a.LoginLimit.Allow(ip) {
		apiError(w, http.StatusTooManyRequests, "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.")
		return
	}
	var req loginRequest
	if !readJSON(w, r, &req) {
		return
	}
	u, err := a.Users.ByEmail(r.Context(), strings.TrimSpace(req.Email))
	hash := u.PasswordHash
	if err != nil {
		hash = service.DummyHash // samakan waktu proses agar email tidak bisa ditebak
	}
	if !service.CheckPassword(hash, req.Password) || err != nil {
		apiError(w, http.StatusUnauthorized, "Email atau kata sandi salah.")
		return
	}
	token, err := a.Sessions.Create(r.Context(), u.ID, a.Opt.SessionTTL)
	if err != nil {
		a.serverError(w, err)
		return
	}
	a.LoginLimit.Reset(ip)
	http.SetCookie(w, &http.Cookie{
		Name: middleware.CookieName, Value: token, Path: "/", HttpOnly: true,
		Secure: a.Opt.CookieSecure, SameSite: http.SameSiteLaxMode, MaxAge: int(a.Opt.SessionTTL.Seconds()),
	})
	writeJSON(w, http.StatusOK, map[string]string{"email": u.Email})
}

func (a *App) Logout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(middleware.CookieName); err == nil {
		_ = a.Sessions.Delete(r.Context(), c.Value)
	}
	http.SetCookie(w, &http.Cookie{Name: middleware.CookieName, Value: "", Path: "/", MaxAge: -1, HttpOnly: true, Secure: a.Opt.CookieSecure})
	writeJSON(w, http.StatusOK, map[string]string{"ok": "keluar"})
}

// Me: GET /api/admin/me → email + token CSRF yang harus dikirim di header X-CSRF-Token.
func (a *App) Me(w http.ResponseWriter, r *http.Request) {
	s := middleware.Current(r)
	writeJSON(w, http.StatusOK, map[string]string{"email": s.Email, "csrf": s.CSRF})
}
