package controller

import (
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strings"
)

// Jenis box (kemasan Snack Box custom) dan tarif kurir disimpan sebagai JSON di tabel settings.
// shortcut: tanpa tabel sendiri; pindahkan ke tabel bila butuh relasi atau riwayat harga.
type BoxType struct {
	Name     string `json:"name"`
	Capacity int    `json:"capacity"` // jumlah slot isi; 1 slot untuk minuman
	Price    int    `json:"price"`    // harga kemasan per box
	Drink    string `json:"drink"`    // minuman bawaan, boleh kosong
	Active   bool   `json:"active"`
	Photo    string `json:"photo"` // path di UPLOAD_DIR (mis. "menu/3fa9...webp"), boleh kosong
}

// boxPhoto: hanya path hasil Images.Save yang diterima, supaya JSON tidak bisa menunjuk berkas lain.
var boxPhoto = regexp.MustCompile(`^menu/[0-9a-f]{16}\.(jpg|png|webp)$`)

type Courier struct {
	Name    string `json:"name"`
	Note    string `json:"note"`
	BaseFee int    `json:"baseFee"` // tarif dasar
	PerKm   int    `json:"perKm"`
	Active  bool   `json:"active"`
}

// Nilai bawaan dari desain mobile order, dipakai sampai admin menyimpan versinya sendiri.
var (
	defaultBoxTypes = []BoxType{
		{"Box Ekonomis", 4, 800, "Air Mineral", true, ""}, {"Big Box", 5, 2300, "Air Mineral", true, ""},
		{"Box Elegant", 4, 1700, "", true, ""}, {"Box Premium", 6, 1000, "", true, ""},
	}
	defaultCouriers = []Courier{
		{"Lalamove", "Mobil · muat banyak box", 30000, 4500, true},
		{"GoSend (Gojek)", "Motor · Instant", 12000, 2500, true},
		{"GrabExpress", "Motor · Instant", 12000, 2600, true},
	}
)

func checkBoxTypes(list []BoxType) string {
	for i := range list {
		b := &list[i]
		b.Name, b.Drink = strings.TrimSpace(b.Name), strings.TrimSpace(b.Drink)
		if b.Name == "" && !b.Active && b.Photo == "" { // baris yang dikosongkan admin: disimpan apa adanya, tidak tampil ke pelanggan
			*b = BoxType{}
			continue
		}
		switch {
		case b.Name == "" || len([]rune(b.Name)) > 40:
			return fmt.Sprintf("Baris %d: nama box wajib diisi (maks. 40 karakter).", i+1)
		case b.Capacity < 2 || b.Capacity > 12:
			return fmt.Sprintf("Baris %d: isi box harus 2–12 slot.", i+1)
		case b.Price < 0 || b.Price > 1_000_000:
			return fmt.Sprintf("Baris %d: harga kemasan tidak wajar.", i+1)
		case len([]rune(b.Drink)) > 40:
			return fmt.Sprintf("Baris %d: nama minuman maks. 40 karakter.", i+1)
		case b.Photo != "" && !boxPhoto.MatchString(b.Photo):
			return fmt.Sprintf("Baris %d: foto tidak valid, unggah ulang.", i+1)
		}
	}
	return ""
}

func checkCouriers(list []Courier) string {
	for i := range list {
		c := &list[i]
		c.Name, c.Note = strings.TrimSpace(c.Name), strings.TrimSpace(c.Note)
		switch {
		case c.Name == "" || len([]rune(c.Name)) > 40:
			return fmt.Sprintf("Baris %d: nama kurir wajib diisi (maks. 40 karakter).", i+1)
		case len([]rune(c.Note)) > 60:
			return fmt.Sprintf("Baris %d: keterangan maks. 60 karakter.", i+1)
		case c.BaseFee < 0 || c.BaseFee > 10_000_000 || c.PerKm < 0 || c.PerKm > 1_000_000:
			return fmt.Sprintf("Baris %d: tarif tidak wajar.", i+1)
		}
	}
	return ""
}

func getList[T any](a *App, w http.ResponseWriter, r *http.Request, key string, def []T) {
	v, err := a.Settings.Get(r.Context(), key, "")
	if err != nil {
		a.serverError(w, err)
		return
	}
	var list []T // jangan unmarshal ke def: backing array-nya global dan akan tertimpa
	if v == "" {
		list = def
	} else if err := json.Unmarshal([]byte(v), &list); err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func saveList[T any](a *App, w http.ResponseWriter, r *http.Request, key string, check func([]T) string) {
	var list []T
	if !readJSON(w, r, &list) {
		return
	}
	msg := check(list)
	if len(list) == 0 || len(list) > 20 {
		msg = "Isi 1–20 baris."
	}
	if msg != "" {
		apiFieldErrors(w, map[string]string{"list": msg})
		return
	}
	b, _ := json.Marshal(list)
	if err := a.Settings.Set(r.Context(), key, string(b)); err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

// GET/PUT /api/admin/box-types dan /api/admin/couriers (body: array lengkap).
func (a *App) BoxTypeGet(w http.ResponseWriter, r *http.Request) {
	getList(a, w, r, "box_types", defaultBoxTypes)
}
func (a *App) BoxTypeSave(w http.ResponseWriter, r *http.Request) {
	saveList(a, w, r, "box_types", checkBoxTypes)
}

// BoxTypePhoto: POST /api/admin/box-types/photo (multipart "photo") -> {"photo": path}.
// Foto baru tersimpan di jenis box setelah admin menekan Simpan (PUT /api/admin/box-types).
// shortcut: tidak dicatat di tabel photos; tambahkan bila nanti ada pembersihan foto tak terpakai.
func (a *App) BoxTypePhoto(w http.ResponseWriter, r *http.Request) {
	file, _, err := r.FormFile("photo")
	if err != nil {
		apiFieldErrors(w, map[string]string{"photo": "Pilih foto terlebih dahulu."})
		return
	}
	defer file.Close()
	saved, err := a.Images.Save(file, "menu")
	if err != nil {
		apiFieldErrors(w, map[string]string{"photo": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"photo": saved.Path})
}
func (a *App) CourierGet(w http.ResponseWriter, r *http.Request) {
	getList(a, w, r, "couriers", defaultCouriers)
}
func (a *App) CourierSave(w http.ResponseWriter, r *http.Request) {
	saveList(a, w, r, "couriers", checkCouriers)
}

// SettingGet: GET /api/admin/settings
func (a *App) SettingGet(w http.ResponseWriter, r *http.Request) {
	v, err := a.Settings.Get(r.Context(), "wa_template", "")
	if err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"waTemplate": v})
}

// SettingSave: PUT /api/admin/settings {"waTemplate": "..."}
func (a *App) SettingSave(w http.ResponseWriter, r *http.Request) {
	var req struct {
		WaTemplate string `json:"waTemplate"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	v := strings.TrimSpace(strings.ReplaceAll(req.WaTemplate, "\r", ""))
	if len([]rune(v)) > 1500 {
		apiFieldErrors(w, map[string]string{"waTemplate": "Template terlalu panjang (maks. 1500 karakter)."})
		return
	}
	if err := a.Settings.Set(r.Context(), "wa_template", v); err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"waTemplate": v})
}
