package database

import (
	"strings"
	"testing"
)

func TestMenuInputValidate(t *testing.T) {
	in := MenuInput{CategoryID: 1, Name: "  Snack Box A ", Contents: []string{" Risoles ", "", "Pastel"}, Price: 25000}
	in.Normalize()
	if in.Name != "Snack Box A" || len(in.Contents) != 2 || in.Unit != "/box" || in.Status != StatusAktif {
		t.Fatalf("normalize salah: %+v", in)
	}
	if errs := in.Validate(); len(errs) != 0 {
		t.Fatalf("seharusnya valid: %v", errs)
	}
	bad := MenuInput{Name: "", CategoryID: 0, Price: -1, Status: "x", Note: strings.Repeat("a", 121)}
	errs := bad.Validate()
	for _, k := range []string{"name", "category", "price", "note", "status"} {
		if errs[k] == "" {
			t.Errorf("error %q seharusnya ada", k)
		}
	}
}
