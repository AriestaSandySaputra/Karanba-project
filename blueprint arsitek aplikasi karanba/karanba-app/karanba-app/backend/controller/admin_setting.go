package controller

import (
	"net/http"
	"strings"
)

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
