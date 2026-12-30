package database

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"strings"
	"time"
)

type User struct {
	ID           int64
	Email        string
	PasswordHash string
}

type UserStore struct{ db *sql.DB }

func NewUserStore(db *sql.DB) *UserStore { return &UserStore{db} }

func (s *UserStore) ByEmail(ctx context.Context, email string) (User, error) {
	var u User
	err := s.db.QueryRowContext(ctx, `SELECT id, email, password_hash FROM admin_users WHERE email = $1`,
		strings.ToLower(strings.TrimSpace(email))).Scan(&u.ID, &u.Email, &u.PasswordHash)
	return u, notFound(err)
}

func (s *UserStore) Count(ctx context.Context) (int, error) {
	var n int
	err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM admin_users`).Scan(&n)
	return n, err
}

func (s *UserStore) Create(ctx context.Context, email, hash string) error {
	_, err := s.db.ExecContext(ctx, `INSERT INTO admin_users (email, password_hash) VALUES ($1, $2)`,
		strings.ToLower(strings.TrimSpace(email)), hash)
	return err
}

// Session adalah sesi admin yang sedang aktif.
type Session struct {
	UserID int64
	Email  string
	CSRF   string
}

type SessionStore struct{ db *sql.DB }

func NewSessionStore(db *sql.DB) *SessionStore { return &SessionStore{db} }

func randToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func hashToken(t string) []byte {
	h := sha256.Sum256([]byte(t))
	return h[:]
}

// Create membuat sesi baru. Token mentah hanya dikembalikan sekali (untuk cookie);
// di database hanya tersimpan hash-nya.
func (s *SessionStore) Create(ctx context.Context, userID int64, ttl time.Duration) (token string, err error) {
	token, err = randToken()
	if err != nil {
		return "", err
	}
	csrf, err := randToken()
	if err != nil {
		return "", err
	}
	_, err = s.db.ExecContext(ctx, `INSERT INTO sessions (token_hash, user_id, csrf, expires_at) VALUES ($1, $2, $3, $4)`,
		hashToken(token), userID, csrf, time.Now().Add(ttl))
	return token, err
}

func (s *SessionStore) Lookup(ctx context.Context, token string) (Session, error) {
	var ss Session
	err := s.db.QueryRowContext(ctx, `
SELECT u.id, u.email, s.csrf FROM sessions s JOIN admin_users u ON u.id = s.user_id
WHERE s.token_hash = $1 AND s.expires_at > now()`, hashToken(token)).Scan(&ss.UserID, &ss.Email, &ss.CSRF)
	return ss, notFound(err)
}

func (s *SessionStore) Delete(ctx context.Context, token string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM sessions WHERE token_hash = $1`, hashToken(token))
	return err
}

func (s *SessionStore) PurgeExpired(ctx context.Context) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM sessions WHERE expires_at <= now()`)
	return err
}
