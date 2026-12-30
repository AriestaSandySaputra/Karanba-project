package controller

import "testing"

func TestCheckBoxTypesPhoto(t *testing.T) {
	for photo, ok := range map[string]bool{
		"":                           true,
		"menu/0123456789abcdef.webp": true,
		"menu/0123456789abcdef.jpg":  true,
		"../.env":                    false,
		"menu/0123456789abcdefxwebp": false,
		"logo/0123456789abcdef.png":  false,
		"menu/0123456789abcdef.svg":  false,
	} {
		msg := checkBoxTypes([]BoxType{{Name: "Box", Capacity: 4, Photo: photo}})
		if (msg == "") != ok {
			t.Errorf("photo %q: pesan %q, harapan valid=%v", photo, msg, ok)
		}
	}
}

func TestCheckBoxTypesEmptyRow(t *testing.T) {
	if msg := checkBoxTypes([]BoxType{{Drink: " ", Price: 500}}); msg != "" {
		t.Errorf("baris kosong & nonaktif harus diterima, dapat %q", msg)
	}
	if msg := checkBoxTypes([]BoxType{{Active: true}}); msg == "" {
		t.Error("baris kosong tapi aktif harus ditolak")
	}
	if msg := checkBoxTypes([]BoxType{{Photo: "../.env"}}); msg == "" {
		t.Error("baris tanpa nama dengan foto tidak valid harus ditolak")
	}
}
