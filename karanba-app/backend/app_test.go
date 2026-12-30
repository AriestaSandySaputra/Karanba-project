package main

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/karanba/karanba-app/backend/controller"
	"github.com/karanba/karanba-app/backend/memstore"
	"github.com/karanba/karanba-app/backend/middleware"
	"github.com/karanba/karanba-app/backend/service"
	"github.com/karanba/karanba-app/web"
)

// Uji menyeluruh (tanpa PostgreSQL) memakai memstore: halaman, API publik, login, CSRF, CRUD, pesanan.
type env struct {
	t   *testing.T
	srv *httptest.Server
	cl  *http.Client
}

func newEnv(t *testing.T) *env {
	t.Helper()
	m := memstore.New(true)
	hash, _ := service.HashPassword("sandi-kuat-123")
	m.Users.Create(nil, "admin@karanba.test", hash) //nolint:staticcheck // context tidak dipakai memstore
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	app := &controller.App{
		Opt: controller.Options{SessionTTL: time.Hour, WANumber: "6281"}, Log: log, Pages: web.Pages(),
		Categories: m.Categories, Menu: m.Menu, Customers: m.Customers, Photos: m.Photos, Orders: m.Orders,
		Settings: m.Settings, Users: m.Users, Sessions: m.Sessions,
		Images:     &service.Images{Dir: t.TempDir(), MaxBytes: 5 << 20},
		LoginLimit: middleware.NewRateLimiter(5, time.Minute), OrderLimit: middleware.NewRateLimiter(50, time.Minute),
	}
	srv := httptest.NewServer(newRouter(app, web.Static(), t.TempDir(), 5<<20, false, log))
	t.Cleanup(srv.Close)
	return &env{t: t, srv: srv, cl: &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

// do mengirim request dengan Origin yang benar; cookie/CSRF disuntik lewat opts.
func (e *env) do(method, path string, body io.Reader, hdr map[string]string) (*http.Response, []byte) {
	e.t.Helper()
	req, _ := http.NewRequest(method, e.srv.URL+path, body)
	req.Header.Set("Origin", e.srv.URL)
	for k, v := range hdr {
		req.Header.Set(k, v)
	}
	res, err := e.cl.Do(req)
	if err != nil {
		e.t.Fatal(err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	return res, b
}

func (e *env) login() map[string]string {
	e.t.Helper()
	res, b := e.do("POST", "/api/admin/login", strings.NewReader(`{"email":"admin@karanba.test","password":"sandi-kuat-123"}`), map[string]string{"Content-Type": "application/json"})
	if res.StatusCode != 200 {
		e.t.Fatalf("login gagal: %d %s", res.StatusCode, b)
	}
	cookie := res.Header.Get("Set-Cookie")
	if !strings.Contains(cookie, "HttpOnly") || !strings.Contains(cookie, "SameSite=Lax") {
		e.t.Errorf("cookie sesi kurang aman: %s", cookie)
	}
	c := strings.Split(cookie, ";")[0]
	_, me := e.do("GET", "/api/admin/me", nil, map[string]string{"Cookie": c})
	var m struct{ Csrf string }
	json.Unmarshal(me, &m)
	return map[string]string{"Cookie": c, "X-CSRF-Token": m.Csrf}
}

func pngBytes() []byte {
	img := image.NewRGBA(image.Rect(0, 0, 32, 18))
	img.Set(1, 1, color.RGBA{200, 50, 50, 255})
	var buf bytes.Buffer
	png.Encode(&buf, img)
	return buf.Bytes()
}

func multipartBody(fields map[string]string, file []byte, fileField string) (io.Reader, string) {
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	for k, v := range fields {
		w.WriteField(k, v)
	}
	if file != nil {
		fw, _ := w.CreateFormFile(fileField, "x.png")
		fw.Write(file)
	}
	w.Close()
	return &buf, w.FormDataContentType()
}

func TestPublicPages(t *testing.T) {
	e := newEnv(t)
	for path, want := range map[string]int{"/": 200, "/order-menu": 200, "/admin/login": 200, "/static/styles.css": 200,
		"/static/order.js": 200, "/static/data.js": 200, "/api/public/menu": 200, "/healthz": 200, "/tidak-ada": 404} {
		if res, _ := e.do("GET", path, nil, nil); res.StatusCode != want {
			t.Errorf("GET %s = %d, harapan %d", path, res.StatusCode, want)
		}
	}
	_, b := e.do("GET", "/static/data.js", nil, nil)
	if !strings.HasPrefix(string(b), "window.KARANBA_DATA = {") || !strings.Contains(string(b), "Snack Box A") {
		t.Error("data.js tidak berisi menu")
	}
	// kode sumber Tailwind tidak boleh bisa diunduh
	if res, _ := e.do("GET", "/static/tailwind/package.json", nil, nil); res.StatusCode != 404 {
		t.Errorf("folder tailwind terbuka: %d", res.StatusCode)
	}
}

func TestAdminNeedsLogin(t *testing.T) {
	e := newEnv(t)
	if res, _ := e.do("GET", "/admin/", nil, nil); res.StatusCode != 303 || res.Header.Get("Location") != "/admin/login" {
		t.Errorf("/admin/ tanpa login: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	for _, p := range []string{"/api/admin/menu", "/api/admin/dashboard", "/api/admin/orders", "/api/admin/me"} {
		if res, _ := e.do("GET", p, nil, nil); res.StatusCode != 401 {
			t.Errorf("GET %s tanpa login = %d, harapan 401", p, res.StatusCode)
		}
	}
	res, _ := e.do("POST", "/api/admin/login", strings.NewReader(`{"email":"admin@karanba.test","password":"salah"}`), map[string]string{"Content-Type": "application/json"})
	if res.StatusCode != 401 {
		t.Errorf("login salah = %d", res.StatusCode)
	}
	// anti-CSRF lintas situs
	req, _ := http.NewRequest("POST", e.srv.URL+"/api/admin/login", strings.NewReader(`{}`))
	req.Header.Set("Origin", "https://jahat.example")
	if r, _ := e.cl.Do(req); r.StatusCode != 403 {
		t.Errorf("origin asing diterima: %d", r.StatusCode)
	}
}

func TestLoginRateLimit(t *testing.T) {
	e := newEnv(t)
	var last int
	for i := 0; i < 7; i++ {
		res, _ := e.do("POST", "/api/admin/login", strings.NewReader(`{"email":"x@y.z","password":"salah"}`), map[string]string{"Content-Type": "application/json"})
		last = res.StatusCode
	}
	if last != 429 {
		t.Errorf("rate limit tidak aktif: %d", last)
	}
}

func TestMenuCRUDAndPhoto(t *testing.T) {
	e := newEnv(t)
	auth := e.login()

	// tanpa token CSRF → ditolak
	body, ct := multipartBody(map[string]string{"name": "X", "category": "1"}, nil, "")
	if res, _ := e.do("POST", "/api/admin/menu", body, map[string]string{"Cookie": auth["Cookie"], "Content-Type": ct}); res.StatusCode != 403 {
		t.Errorf("tanpa CSRF = %d, harapan 403", res.StatusCode)
	}

	// validasi
	body, ct = multipartBody(map[string]string{"name": "", "category": "1", "price": "-5"}, nil, "")
	hdr := map[string]string{"Cookie": auth["Cookie"], "X-CSRF-Token": auth["X-CSRF-Token"], "Content-Type": ct}
	if res, b := e.do("POST", "/api/admin/menu", body, hdr); res.StatusCode != 422 || !strings.Contains(string(b), `"name"`) {
		t.Errorf("validasi: %d %s", res.StatusCode, b)
	}

	// buat + foto PNG
	body, ct = multipartBody(map[string]string{"name": "Menu Uji <b>", "category": "2", "price": "12500", "unit": "/box", "contents": "A\nB\n\nC", "status": "aktif"}, pngBytes(), "photo")
	hdr["Content-Type"] = ct
	res, b := e.do("POST", "/api/admin/menu", body, hdr)
	if res.StatusCode != 201 {
		t.Fatalf("buat menu: %d %s", res.StatusCode, b)
	}
	var created struct{ ID int64 }
	json.Unmarshal(b, &created)

	// tampil di API publik dengan foto
	_, pub := e.do("GET", "/api/public/menu", nil, nil)
	if !strings.Contains(string(pub), "Menu Uji") || !strings.Contains(string(pub), "menu/") {
		t.Error("menu baru/foto tidak muncul di API publik")
	}

	// file bukan gambar ditolak
	body, ct = multipartBody(map[string]string{"name": "Palsu", "category": "1"}, []byte("<?php echo 1;"), "photo")
	hdr["Content-Type"] = ct
	if res, b := e.do("POST", "/api/admin/menu", body, hdr); res.StatusCode != 422 || !strings.Contains(string(b), "photo") {
		t.Errorf("file bukan gambar: %d %s", res.StatusCode, b)
	}

	// sembunyikan → hilang dari publik
	jh := map[string]string{"Cookie": auth["Cookie"], "X-CSRF-Token": auth["X-CSRF-Token"], "Content-Type": "application/json"}
	path := "/api/admin/menu/" + itoa(created.ID)
	if res, _ := e.do("PATCH", path+"/status", strings.NewReader(`{"status":"sembunyi"}`), jh); res.StatusCode != 200 {
		t.Errorf("ubah status: %d", res.StatusCode)
	}
	_, pub = e.do("GET", "/api/public/menu", nil, nil)
	if strings.Contains(string(pub), "Menu Uji") {
		t.Error("menu tersembunyi masih tampil di publik")
	}
	if res, _ := e.do("PATCH", path+"/status", strings.NewReader(`{"status":"ngawur"}`), jh); res.StatusCode != 422 {
		t.Errorf("status tidak valid = %d", res.StatusCode)
	}

	// hapus
	if res, _ := e.do("DELETE", path, nil, jh); res.StatusCode != 200 {
		t.Errorf("hapus: %d", res.StatusCode)
	}
	if res, _ := e.do("GET", path, nil, jh); res.StatusCode != 404 {
		t.Errorf("setelah hapus = %d", res.StatusCode)
	}
}

func TestOrderFlow(t *testing.T) {
	e := newEnv(t)
	post := func(js string) (*http.Response, []byte) {
		return e.do("POST", "/api/public/orders", strings.NewReader(js), map[string]string{"Content-Type": "application/json"})
	}
	// harga dari browser diabaikan (field tak dikenal ditolak), total dihitung server: Snack Box A 25000 x 4
	if res, _ := post(`{"name":"Budi","items":[{"id":1,"qty":4,"price":1}]}`); res.StatusCode != 400 {
		t.Errorf("field harga dari klien harus ditolak, dapat %d", res.StatusCode)
	}
	res, b := post(`{"name":"Budi","phone":"0812-3456","note":"Kirim Senin","items":[{"id":1,"qty":4}]}`)
	if res.StatusCode != 201 {
		t.Fatalf("buat pesanan: %d %s", res.StatusCode, b)
	}
	var out struct {
		Total int
		WaUrl string
	}
	json.Unmarshal(b, &out)
	if out.Total != 100000 || !strings.HasPrefix(out.WaUrl, "https://api.whatsapp.com/send?phone=6281&text=") || !strings.Contains(out.WaUrl, "Rp+100.000") {
		t.Errorf("hasil pesanan salah: %+v", out)
	}
	for name, js := range map[string]string{
		"tanpa nama":   `{"name":"","items":[{"id":1,"qty":1}]}`,
		"tanpa item":   `{"name":"A","items":[]}`,
		"qty nol":      `{"name":"A","items":[{"id":1,"qty":0}]}`,
		"id tak ada":   `{"name":"A","items":[{"id":9999,"qty":1}]}`,
		"duplikat":     `{"name":"A","items":[{"id":1,"qty":1},{"id":1,"qty":2}]}`,
		"HP tidak sah": `{"name":"A","phone":"abc","items":[{"id":1,"qty":1}]}`,
	} {
		if res, _ := post(js); res.StatusCode != 422 {
			t.Errorf("%s: %d, harapan 422", name, res.StatusCode)
		}
	}
	// muncul di dashboard admin
	auth := e.login()
	_, d := e.do("GET", "/api/admin/orders", nil, auth)
	if !strings.Contains(string(d), "Budi") || !strings.Contains(string(d), `"status":"diterima"`) {
		t.Errorf("pesanan tidak muncul di admin dengan status diterima: %s", d)
	}

	// isi box per item tidak bisa dipesan lewat alur lama dan tidak tampil di website
	_, pub := e.do("GET", "/api/public/menu", nil, nil)
	if strings.Contains(string(pub), "Lemper Ayam") || strings.Contains(string(pub), "isi-snack") {
		t.Error("isi box per item bocor ke website publik")
	}

	// ubah status pesanan
	var list []struct{ ID int64 }
	json.Unmarshal(d, &list)
	jh := map[string]string{"Cookie": auth["Cookie"], "X-CSRF-Token": auth["X-CSRF-Token"], "Content-Type": "application/json"}
	path := "/api/admin/orders/" + itoa(list[0].ID) + "/status"
	if res, b := e.do("PATCH", path, strings.NewReader(`{"status":"dibayar"}`), jh); res.StatusCode != 200 {
		t.Errorf("ubah status pesanan: %d %s", res.StatusCode, b)
	}
	if res, _ := e.do("PATCH", path, strings.NewReader(`{"status":"baru"}`), jh); res.StatusCode != 422 {
		t.Errorf("status lama harus ditolak, dapat %d", res.StatusCode)
	}
	if res, _ := e.do("PATCH", "/api/admin/orders/9999/status", strings.NewReader(`{"status":"selesai"}`), jh); res.StatusCode != 404 {
		t.Errorf("pesanan tak ada = %d", res.StatusCode)
	}
	_, dash := e.do("GET", "/api/admin/dashboard", nil, auth)
	if !strings.Contains(string(dash), `"dibayar":1`) || !strings.Contains(string(dash), `"revenueMonth":100000`) {
		t.Errorf("ringkasan pesanan salah: %s", dash)
	}
}

func TestBoxTypesAndCouriers(t *testing.T) {
	e := newEnv(t)
	auth := e.login()
	jh := map[string]string{"Cookie": auth["Cookie"], "X-CSRF-Token": auth["X-CSRF-Token"], "Content-Type": "application/json"}
	if _, b := e.do("GET", "/api/admin/box-types", nil, auth); !strings.Contains(string(b), "Big Box") {
		t.Errorf("jenis box bawaan tidak ada: %s", b)
	}
	for name, js := range map[string]string{
		"kosong":      `[]`,
		"nama kosong": `[{"name":" ","capacity":4,"price":800,"active":true}]`,
		"slot ngawur": `[{"name":"X","capacity":99,"price":800,"active":true}]`,
		"field asing": `[{"name":"X","capacity":4,"price":800,"hack":1}]`,
	} {
		if res, _ := e.do("PUT", "/api/admin/box-types", strings.NewReader(js), jh); res.StatusCode < 400 {
			t.Errorf("%s: diterima (%d)", name, res.StatusCode)
		}
	}
	if res, b := e.do("PUT", "/api/admin/box-types", strings.NewReader(`[{"name":" Box Uji ","capacity":3,"price":1500,"drink":"Teh","active":false}]`), jh); res.StatusCode != 200 {
		t.Fatalf("simpan jenis box: %d %s", res.StatusCode, b)
	}
	if _, b := e.do("GET", "/api/admin/box-types", nil, auth); !strings.Contains(string(b), `"name":"Box Uji"`) || strings.Contains(string(b), "Big Box") {
		t.Errorf("jenis box tidak tersimpan: %s", b)
	}
	if res, _ := e.do("PUT", "/api/admin/couriers", strings.NewReader(`[{"name":"Kurir","baseFee":-1,"perKm":0}]`), jh); res.StatusCode != 422 {
		t.Errorf("tarif negatif diterima: %d", res.StatusCode)
	}
	if res, b := e.do("PUT", "/api/admin/couriers", strings.NewReader(`[{"name":"Kurir Sendiri","note":"Motor","baseFee":10000,"perKm":2000,"active":true}]`), jh); res.StatusCode != 200 {
		t.Errorf("simpan kurir: %d %s", res.StatusCode, b)
	}
	// tanpa CSRF ditolak
	if res, _ := e.do("PUT", "/api/admin/couriers", strings.NewReader(`[]`), map[string]string{"Cookie": auth["Cookie"]}); res.StatusCode != 403 {
		t.Errorf("tanpa CSRF = %d", res.StatusCode)
	}
}

func TestSecurityHeaders(t *testing.T) {
	e := newEnv(t)
	res, _ := e.do("GET", "/admin/login", nil, nil)
	for _, k := range []string{"Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy"} {
		if res.Header.Get(k) == "" {
			t.Errorf("header %s tidak ada", k)
		}
	}
	if res.Header.Get("Cache-Control") != "no-store" {
		t.Error("halaman admin harus no-store")
	}
}

func itoa(n int64) string { b, _ := json.Marshal(n); return string(b) }
