// Package services berisi logika pendukung yang bukan bagian dari model/controller.
package service

import "golang.org/x/crypto/bcrypt"

func HashPassword(p string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(p), bcrypt.DefaultCost)
	return string(b), err
}

func CheckPassword(hash, p string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(p)) == nil
}

// DummyHash dipakai agar waktu respons login sama baik email ada maupun tidak.
var DummyHash, _ = HashPassword("tidak-dipakai-untuk-login")
