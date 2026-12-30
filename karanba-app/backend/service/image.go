package service

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"image"
	_ "image/jpeg" // mendaftarkan decoder untuk image.DecodeConfig
	_ "image/png"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
)

// Images menyimpan foto unggahan ke UPLOAD_DIR.
//
// Kompresi/pemotongan 16:9 dilakukan di browser (web/static/admin.js) sebelum unggah.
// Server tetap memvalidasi isi berkas (bukan hanya ekstensi) dan menolak tipe lain.
// TODO: untuk resize di sisi server gunakan library seperti github.com/disintegration/imaging
// atau libvips, lalu encode ulang ke WebP.
type Images struct {
	Dir      string
	MaxBytes int64
}

type Saved struct {
	Path          string // relatif terhadap Dir, mis. "menu/3fa9...webp"
	Width, Height int
	Bytes         int
}

var allowed = map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}

var ErrBadImage = errors.New("file harus berupa gambar JPG, PNG, atau WebP")

// Save memvalidasi dan menyimpan satu berkas. kind: "menu" atau "logo".
func (im *Images) Save(f multipart.File, kind string) (Saved, error) {
	if kind != "menu" && kind != "logo" {
		return Saved{}, errors.New("jenis foto tidak valid")
	}
	data, err := io.ReadAll(io.LimitReader(f, im.MaxBytes+1))
	if err != nil {
		return Saved{}, err
	}
	if int64(len(data)) > im.MaxBytes {
		return Saved{}, fmt.Errorf("ukuran foto melebihi %d MB", im.MaxBytes>>20)
	}
	ext, ok := allowed[http.DetectContentType(data)]
	if !ok {
		return Saved{}, ErrBadImage
	}
	var w, h int
	if ext != ".webp" { // DecodeConfig hanya mengenal jpeg/png dari stdlib
		cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
		if err != nil {
			return Saved{}, ErrBadImage
		}
		w, h = cfg.Width, cfg.Height
		if w > 8000 || h > 8000 {
			return Saved{}, errors.New("dimensi foto terlalu besar (maks 8000 px)")
		}
	}

	rnd := make([]byte, 8)
	if _, err := rand.Read(rnd); err != nil {
		return Saved{}, err
	}
	rel := filepath.Join(kind, hex.EncodeToString(rnd)+ext) // nama acak: tidak memakai nama dari pengguna
	full := filepath.Join(im.Dir, rel)
	if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
		return Saved{}, err
	}
	out, err := os.OpenFile(full, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
	if err != nil {
		return Saved{}, err
	}
	defer out.Close()
	if _, err := out.Write(data); err != nil {
		return Saved{}, err
	}
	return Saved{Path: filepath.ToSlash(rel), Width: w, Height: h, Bytes: len(data)}, nil
}
