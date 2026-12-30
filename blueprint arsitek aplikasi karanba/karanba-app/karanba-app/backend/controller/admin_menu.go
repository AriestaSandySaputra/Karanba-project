package controller

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/karanba/karanba-app/backend/database"
)

func pathID(r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	return id, err == nil && id > 0
}

// MenuList: GET /api/admin/menu?q=&cat=&status= → {items, categories}
func (a *App) MenuList(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	cat, _ := strconv.Atoi(q.Get("cat"))
	f := database.MenuFilter{CategoryID: cat, Status: q.Get("status"), Q: strings.TrimSpace(q.Get("q"))}
	if f.Status != "" && !database.ValidStatus(f.Status) {
		f.Status = ""
	}
	items, err := a.Menu.List(r.Context(), f)
	if err != nil {
		a.serverError(w, err)
		return
	}
	cats, err := a.Categories.List(r.Context())
	if err != nil {
		a.serverError(w, err)
		return
	}
	if items == nil {
		items = []database.MenuItem{}
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "categories": cats})
}

func (a *App) MenuGet(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(r)
	if !ok {
		apiError(w, http.StatusNotFound, "Menu tidak ditemukan.")
		return
	}
	it, err := a.Menu.Get(r.Context(), id)
	if errors.Is(err, database.ErrNotFound) {
		apiError(w, http.StatusNotFound, "Menu tidak ditemukan.")
		return
	} else if err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, it)
}

// readMenuForm membaca form multipart menu. Foto (opsional) divalidasi dan disimpan.
func (a *App) readMenuForm(r *http.Request) (database.MenuInput, map[string]string) {
	_ = r.ParseMultipartForm(8 << 20)
	cat, _ := strconv.Atoi(r.FormValue("category"))
	price, _ := strconv.Atoi(strings.TrimSpace(r.FormValue("price")))
	pf := r.FormValue("price_from")
	in := database.MenuInput{
		CategoryID: cat,
		Name:       r.FormValue("name"),
		Contents:   strings.Split(strings.ReplaceAll(r.FormValue("contents"), "\r", ""), "\n"),
		Note:       r.FormValue("note"),
		Price:      price,
		Unit:       r.FormValue("unit"),
		PriceFrom:  pf == "on" || pf == "true" || pf == "1",
		Status:     r.FormValue("status"),
	}
	in.Normalize()
	errs := in.Validate()

	if file, _, err := r.FormFile("photo"); err == nil {
		defer file.Close()
		saved, err := a.Images.Save(file, "menu")
		if err != nil {
			errs["photo"] = err.Error()
		} else if pid, err := a.Photos.Create(r.Context(), database.Photo{Kind: "menu", Path: saved.Path, Width: saved.Width, Height: saved.Height, Bytes: saved.Bytes}); err != nil {
			errs["photo"] = "Foto gagal disimpan."
			a.Log.Error("simpan foto", "err", err)
		} else {
			in.PhotoID = pid
		}
	}
	return in, errs
}

// MenuCreate: POST /api/admin/menu (multipart/form-data)
func (a *App) MenuCreate(w http.ResponseWriter, r *http.Request) {
	in, errs := a.readMenuForm(r)
	if len(errs) > 0 {
		apiFieldErrors(w, errs)
		return
	}
	id, err := a.Menu.Create(r.Context(), in)
	if err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

// MenuUpdate: POST /api/admin/menu/{id} (multipart; foto opsional — tanpa foto, foto lama dipertahankan)
func (a *App) MenuUpdate(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(r)
	if !ok {
		apiError(w, http.StatusNotFound, "Menu tidak ditemukan.")
		return
	}
	in, errs := a.readMenuForm(r)
	if len(errs) > 0 {
		apiFieldErrors(w, errs)
		return
	}
	if err := a.Menu.Update(r.Context(), id, in); errors.Is(err, database.ErrNotFound) {
		apiError(w, http.StatusNotFound, "Menu tidak ditemukan.")
		return
	} else if err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"id": id})
}

// MenuStatus: PATCH /api/admin/menu/{id}/status {"status":"aktif|habis|sembunyi"}
func (a *App) MenuStatus(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(r)
	var req struct {
		Status string `json:"status"`
	}
	if !ok || !readJSON(w, r, &req) {
		if !ok {
			apiError(w, http.StatusNotFound, "Menu tidak ditemukan.")
		}
		return
	}
	if !database.ValidStatus(req.Status) {
		apiFieldErrors(w, map[string]string{"status": "Status tidak valid."})
		return
	}
	if err := a.Menu.SetStatus(r.Context(), id, req.Status); errors.Is(err, database.ErrNotFound) {
		apiError(w, http.StatusNotFound, "Menu tidak ditemukan.")
		return
	} else if err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": req.Status})
}

// MenuDelete: DELETE /api/admin/menu/{id}
func (a *App) MenuDelete(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(r)
	if !ok {
		apiError(w, http.StatusNotFound, "Menu tidak ditemukan.")
		return
	}
	if err := a.Menu.Delete(r.Context(), id); errors.Is(err, database.ErrNotFound) {
		apiError(w, http.StatusNotFound, "Menu tidak ditemukan.")
		return
	} else if err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"ok": "dihapus"})
}
