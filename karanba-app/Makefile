# Perintah umum. Jalankan `make` untuk melihat daftar.
-include .env
export

.PHONY: help demo run build test css css-watch db-up db-down tidy

help:
	@echo "make db-up      jalankan PostgreSQL (Docker)"
	@echo "make demo       jalankan tanpa database (data contoh di memori)"
	@echo "make run        jalankan server di http://localhost:8080"
	@echo "make css        build Tailwind CSS (styles.css + app-menuorder.css)"
	@echo "make css-watch  build otomatis saat template berubah"
	@echo "make test       jalankan tes Go"
	@echo "make build      build binary ke bin/karanba"

run:
	go run ./backend

demo:
	USE_MEMORY_DB=true ADMIN_EMAIL=admin@contoh.com ADMIN_PASSWORD=sandi-demo-12345 go run ./backend

build:
	CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/karanba ./backend

test:
	go test ./...

css:
	cd web/tailwind && npm install --no-audit --no-fund && npm run build

css-watch:
	cd web/tailwind && (npm run watch:admin & npm run watch:order)

db-up:
	docker compose up -d db

db-down:
	docker compose down

tidy:
	go mod tidy
