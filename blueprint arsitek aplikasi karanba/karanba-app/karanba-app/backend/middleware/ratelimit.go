package middleware

import (
	"sync"
	"time"
)

// RateLimiter membatasi percobaan per kunci (mis. alamat IP) dalam jendela waktu tertentu.
// Berjalan di memori: cukup untuk satu instance. Untuk beberapa instance pakai Redis/PostgreSQL.
type RateLimiter struct {
	mu     sync.Mutex
	max    int
	window time.Duration
	hits   map[string][]time.Time
}

func NewRateLimiter(max int, window time.Duration) *RateLimiter {
	return &RateLimiter{max: max, window: window, hits: map[string][]time.Time{}}
}

// Allow mencatat satu percobaan dan mengembalikan false jika sudah melewati batas.
func (l *RateLimiter) Allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	recent := l.hits[key][:0]
	for _, t := range l.hits[key] {
		if now.Sub(t) < l.window {
			recent = append(recent, t)
		}
	}
	if len(recent) >= l.max {
		l.hits[key] = recent
		return false
	}
	l.hits[key] = append(recent, now)
	return true
}

// Reset menghapus catatan kunci (dipanggil setelah login berhasil).
func (l *RateLimiter) Reset(key string) {
	l.mu.Lock()
	delete(l.hits, key)
	l.mu.Unlock()
}
