package controller

import (
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"

	"github.com/karanba/karanba-app/backend/database"
)

/* ---------- data publik (dipakai order-menu.html) ---------- */

type publicItem struct {
	ID        int64    `json:"id"`
	Name      string   `json:"name"`
	Img       string   `json:"img,omitempty"`
	Isi       []string `json:"isi"`
	Note      string   `json:"note,omitempty"`
	Harga     int      `json:"harga,omitempty"`
	Satuan    string   `json:"satuan,omitempty"`
	MulaiDari bool     `json:"mulaiDari,omitempty"`
	Habis     bool     `json:"habis,omitempty"`
}

type publicCategory struct {
	Title string       `json:"title"`
	Desc  string       `json:"desc"`
	Items []publicItem `json:"items"`
}

type publicCustomer struct {
	Name string `json:"name"`
	Row  int    `json:"row"`
	Logo string `json:"logo"`
}

type publicPayload struct {
	Menu      map[string]*publicCategory `json:"menu"`
	Customers []publicCustomer           `json:"customers"`
	Settings  struct {
		WaTemplate string `json:"waTemplate"`
	} `json:"settings"`
}

// isBoxPiece: kategori "isi-*" berisi isi Snack Box custom (per item), bukan paket yang dijual sendiri.
func isBoxPiece(slug string) bool { return strings.HasPrefix(slug, "isi-") }

// payload bentuknya sama dengan window.KARANBA_DATA di website statis lama.
// Menu berstatus "sembunyi" dan isi box per item tidak ikut dikirim.
func (a *App) payload(r *http.Request) (*publicPayload, error) {
	ctx := r.Context()
	cats, err := a.Categories.List(ctx)
	if err != nil {
		return nil, err
	}
	items, err := a.Menu.List(ctx, database.MenuFilter{PublicOnly: true})
	if err != nil {
		return nil, err
	}
	custs, err := a.Customers.List(ctx)
	if err != nil {
		return nil, err
	}
	p := &publicPayload{Menu: map[string]*publicCategory{}, Customers: []publicCustomer{}}
	for _, c := range cats {
		if isBoxPiece(c.Slug) {
			continue
		}
		p.Menu[c.Slug] = &publicCategory{Title: c.Title, Desc: c.Description, Items: []publicItem{}}
	}
	for _, it := range items {
		c := p.Menu[it.CategorySlug]
		if c == nil {
			continue
		}
		isi := it.Contents
		if isi == nil {
			isi = []string{}
		}
		c.Items = append(c.Items, publicItem{ID: it.ID, Name: it.Name, Img: it.PhotoPath, Isi: isi, Note: it.Note,
			Harga: it.Price, Satuan: it.Unit, MulaiDari: it.PriceFrom, Habis: it.Status == database.StatusHabis})
	}
	for _, c := range custs {
		if c.PhotoPath != "" {
			p.Customers = append(p.Customers, publicCustomer{Name: c.Name, Row: c.Row, Logo: c.PhotoPath})
		}
	}
	if p.Settings.WaTemplate, err = a.Settings.Get(ctx, "wa_template", ""); err != nil {
		return nil, err
	}
	return p, nil
}

// DataJS menyajikan /static/data.js dinamis dari database (dipakai app.js).
func (a *App) DataJS(w http.ResponseWriter, r *http.Request) {
	p, err := a.payload(r)
	if err != nil {
		a.serverError(w, err)
		return
	}
	b, err := json.Marshal(p)
	if err != nil {
		a.serverError(w, err)
		return
	}
	w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Write([]byte("window.KARANBA_DATA = "))
	w.Write(b)
	w.Write([]byte(";\n"))
}

// APIMenu mengembalikan data yang sama sebagai JSON (dipakai order-menu.html).
func (a *App) APIMenu(w http.ResponseWriter, r *http.Request) {
	p, err := a.payload(r)
	if err != nil {
		a.serverError(w, err)
		return
	}
	w.Header().Set("Cache-Control", "no-cache")
	writeJSON(w, http.StatusOK, p)
}

/* ---------- pemilihan menu → pesanan ---------- */

type orderRequest struct {
	Name  string `json:"name"`
	Phone string `json:"phone"`
	Note  string `json:"note"`
	Items []struct {
		ID  int64 `json:"id"`
		Qty int   `json:"qty"`
	} `json:"items"`
}

var phoneRe = regexp.MustCompile(`^\+?[0-9 \-]{6,20}$`)

func rupiah(n int) string {
	s := fmt.Sprint(n)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "." + s[i:]
	}
	return "Rp " + s
}

// CreateOrder menyimpan pesanan. Harga SELALU dihitung ulang dari database
// (harga dari browser diabaikan), lalu membalas tautan WhatsApp berisi rincian pesanan.
func (a *App) CreateOrder(w http.ResponseWriter, r *http.Request) {
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	if !a.OrderLimit.Allow(ip) {
		apiError(w, http.StatusTooManyRequests, "Terlalu banyak pesanan dari perangkat ini. Coba lagi nanti.")
		return
	}
	var req orderRequest
	if !readJSON(w, r, &req) {
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Phone = strings.TrimSpace(req.Phone)
	req.Note = strings.TrimSpace(req.Note)

	errs := map[string]string{}
	if req.Name == "" || len([]rune(req.Name)) > 60 {
		errs["name"] = "Nama wajib diisi (maks. 60 karakter)."
	}
	if req.Phone != "" && !phoneRe.MatchString(req.Phone) {
		errs["phone"] = "Nomor HP tidak valid."
	}
	if len([]rune(req.Note)) > 300 {
		errs["note"] = "Catatan maksimal 300 karakter."
	}
	if len(req.Items) == 0 || len(req.Items) > 30 {
		errs["items"] = "Pilih minimal 1 menu (maks. 30)."
	}
	if len(errs) > 0 {
		apiFieldErrors(w, errs)
		return
	}

	menu, err := a.Menu.List(r.Context(), database.MenuFilter{PublicOnly: true})
	if err != nil {
		a.serverError(w, err)
		return
	}
	byID := map[int64]database.MenuItem{}
	for _, it := range menu {
		if !isBoxPiece(it.CategorySlug) {
			byID[it.ID] = it
		}
	}

	order := database.Order{Name: req.Name, Phone: req.Phone, Note: req.Note}
	seen := map[int64]bool{}
	for _, line := range req.Items {
		it, ok := byID[line.ID]
		switch {
		case !ok || seen[line.ID]:
			errs["items"] = "Ada menu yang tidak ditemukan atau terduplikasi."
		case it.Status == database.StatusHabis:
			errs["items"] = it.Name + " sedang habis."
		case line.Qty < 1 || line.Qty > 1000:
			errs["items"] = "Jumlah tiap menu harus 1–1000."
		case it.Price <= 0:
			errs["items"] = it.Name + " belum memiliki harga. Tanyakan lewat WhatsApp."
		}
		if errs["items"] != "" {
			apiFieldErrors(w, errs)
			return
		}
		seen[line.ID] = true
		order.Items = append(order.Items, database.OrderLine{ID: it.ID, Name: it.Name, Price: it.Price, Qty: line.Qty})
		order.Total += it.Price * line.Qty
	}

	id, err := a.Orders.Create(r.Context(), order)
	if err != nil {
		a.serverError(w, err)
		return
	}

	var b strings.Builder
	b.WriteString("Halo Karanba, saya ingin memesan:\n\n")
	for _, l := range order.Items {
		fmt.Fprintf(&b, "- %s x%d = %s\n", l.Name, l.Qty, rupiah(l.Price*l.Qty))
	}
	fmt.Fprintf(&b, "\nTotal: %s\n\nNama: %s\n", rupiah(order.Total), order.Name)
	if order.Phone != "" {
		fmt.Fprintf(&b, "No. HP: %s\n", order.Phone)
	}
	if order.Note != "" {
		fmt.Fprintf(&b, "Catatan: %s\n", order.Note)
	}
	fmt.Fprintf(&b, "No. pesanan: #%d\n\nMohon konfirmasi ketersediaan dan pembayarannya ya.", id)

	writeJSON(w, http.StatusCreated, map[string]any{
		"id": id, "total": order.Total,
		"waUrl": "https://api.whatsapp.com/send?phone=" + a.Opt.WANumber + "&text=" + url.QueryEscape(b.String()),
	})
}
