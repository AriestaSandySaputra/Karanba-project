-- Skema awal Karanba. File dijalankan berurutan oleh internal/database/migrate.go.

CREATE TABLE categories (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort        INT  NOT NULL DEFAULT 0
);

CREATE TABLE photos (
  id         BIGSERIAL PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('menu', 'logo')),
  path       TEXT NOT NULL UNIQUE,            -- relatif terhadap UPLOAD_DIR, mis. menu/abc.webp
  width      INT  NOT NULL DEFAULT 0,
  height     INT  NOT NULL DEFAULT 0,
  bytes      INT  NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE menu_items (
  id          BIGSERIAL PRIMARY KEY,
  category_id INT  NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name        TEXT NOT NULL,
  contents    JSONB NOT NULL DEFAULT '[]',     -- daftar isi menu: ["Risoles","Air mineral"]
  note        TEXT NOT NULL DEFAULT '',
  price       INT  NOT NULL DEFAULT 0 CHECK (price >= 0),
  unit        TEXT NOT NULL DEFAULT '/box',
  price_from  BOOLEAN NOT NULL DEFAULT false,  -- tampilkan "Mulai dari"
  status      TEXT NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'habis', 'sembunyi')),
  photo_id    BIGINT REFERENCES photos(id) ON DELETE SET NULL,
  sort        INT  NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX menu_items_category_sort_idx ON menu_items (category_id, sort);
CREATE INDEX menu_items_status_idx ON menu_items (status);

CREATE TABLE customers (
  id       BIGSERIAL PRIMARY KEY,
  name     TEXT NOT NULL,
  row_no   SMALLINT NOT NULL DEFAULT 1 CHECK (row_no IN (1, 2)),
  photo_id BIGINT REFERENCES photos(id) ON DELETE SET NULL,
  sort     INT NOT NULL DEFAULT 0
);

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE admin_users (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash BYTEA PRIMARY KEY,                -- SHA-256 dari token di cookie
  user_id    BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  csrf       TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);

CREATE TABLE audit_log (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id            BIGSERIAL PRIMARY KEY,
  customer_name TEXT NOT NULL,
  phone         TEXT NOT NULL DEFAULT '',
  note          TEXT NOT NULL DEFAULT '',
  items         JSONB NOT NULL,               -- salinan: [{"id":1,"name":"Snack Box A","price":25000,"qty":10}]
  total         INT  NOT NULL CHECK (total >= 0),  -- dihitung server dari harga di database
  status        TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'diproses', 'selesai', 'batal')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX orders_created_idx ON orders (created_at DESC);
