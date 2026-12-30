// Package web menyertakan halaman HTML dan aset statis (View) ke dalam binary.
// Folder tailwind/ (sumber CSS) sengaja tidak ikut: hanya hasil build di static/styles.css.
package web

import (
	"embed"
	"io/fs"
)

//go:embed *.html all:static
var files embed.FS

// Pages mengembalikan berkas .html di root web/.
func Pages() fs.FS { return files }

// Static mengembalikan isi folder static/ (CSS Tailwind, JS, font), disajikan di /static/.
func Static() fs.FS { sub, _ := fs.Sub(files, "static"); return sub }
