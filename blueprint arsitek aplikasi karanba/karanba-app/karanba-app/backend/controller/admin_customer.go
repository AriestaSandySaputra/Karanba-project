package controller

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/karanba/karanba-app/backend/database"
)

// CustomerList: GET /api/admin/customers
func (a *App) CustomerList(w http.ResponseWriter, r *http.Request) {
	list, err := a.Customers.List(r.Context())
	if err != nil {
		a.serverError(w, err)
		return
	}
	if list == nil {
		list = []database.Customer{}
	}
	writeJSON(w, http.StatusOK, list)
}

// CustomerCreate: POST /api/admin/customers (multipart: name, row, logo)
func (a *App) CustomerCreate(w http.ResponseWriter, r *http.Request) {
	_ = r.ParseMultipartForm(8 << 20)
	name := strings.TrimSpace(r.FormValue("name"))
	row, _ := strconv.Atoi(r.FormValue("row"))
	errs := map[string]string{}
	if name == "" || len([]rune(name)) > 60 {
		errs["name"] = "Nama wajib diisi (maks. 60 karakter)."
	}
	if row != 1 && row != 2 {
		errs["row"] = "Baris harus 1 atau 2."
	}
	var photoID int64
	file, _, err := r.FormFile("logo")
	if err != nil {
		errs["logo"] = "Logo wajib diunggah."
	} else {
		defer file.Close()
		if len(errs) == 0 {
			saved, err := a.Images.Save(file, "logo")
			if err != nil {
				errs["logo"] = err.Error()
			} else if photoID, err = a.Photos.Create(r.Context(), database.Photo{Kind: "logo", Path: saved.Path, Width: saved.Width, Height: saved.Height, Bytes: saved.Bytes}); err != nil {
				a.serverError(w, err)
				return
			}
		}
	}
	if len(errs) > 0 {
		apiFieldErrors(w, errs)
		return
	}
	id, err := a.Customers.Create(r.Context(), name, row, photoID)
	if err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

// CustomerDelete: DELETE /api/admin/customers/{id}
func (a *App) CustomerDelete(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(r)
	if !ok {
		apiError(w, http.StatusNotFound, "Pelanggan tidak ditemukan.")
		return
	}
	if err := a.Customers.Delete(r.Context(), id); errors.Is(err, database.ErrNotFound) {
		apiError(w, http.StatusNotFound, "Pelanggan tidak ditemukan.")
		return
	} else if err != nil {
		a.serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"ok": "dihapus"})
}
