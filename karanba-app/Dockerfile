# --- 1) Build CSS Tailwind ---
FROM node:22-alpine AS css
WORKDIR /w/tailwind
COPY web/tailwind/package*.json ./
RUN npm ci
COPY web/*.html /w/
COPY web/static/*.js /w/static/
COPY web/tailwind/ ./
RUN npm run build

# --- 2) Build binary Go ---
FROM golang:1.24-alpine AS build
WORKDIR /src
COPY go.mod go.sum* ./
RUN go mod download
COPY . .
COPY --from=css /w/static/styles.css /w/static/app-menuorder.css web/static/
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/karanba ./backend

# --- 3) Image akhir (non-root) ---
FROM alpine:3.20
RUN adduser -D -u 10001 app && mkdir -p /data/uploads && chown app /data/uploads
COPY --from=build /out/karanba /usr/local/bin/karanba
USER app
ENV UPLOAD_DIR=/data/uploads ADDR=:8080
EXPOSE 8080
ENTRYPOINT ["karanba"]
