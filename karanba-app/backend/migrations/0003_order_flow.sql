-- Alur pesanan sesuai desain mobile order (Desain Mobile Order Menu Karanba):
-- Snack Box custom dari isi per item, jadwal & alamat kirim, kurir + ongkir, metode bayar, status 5 tahap.
-- Jenis box & tarif kurir disimpan di tabel settings (JSON), nilai bawaannya ada di kode (controller).

-- Isi box per item. Slug berawalan "isi-" tidak tampil sebagai kategori di website utama.
INSERT INTO categories (slug,title,description,sort) VALUES ('isi-snack','Isi Box · Snack','Kue untuk slot snack di Snack Box custom.',10) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (slug,title,description,sort) VALUES ('isi-minuman','Isi Box · Minuman','Minuman untuk slot minuman di Snack Box custom.',11) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (slug,title,description,sort) VALUES ('isi-buah','Isi Box · Buah','Buah untuk slot snack di Snack Box custom.',12) ON CONFLICT (slug) DO NOTHING;

INSERT INTO menu_items (category_id,name,note,price,unit,sort) SELECT id,v.name,v.note,v.price,'/pcs',v.sort FROM categories,
  (VALUES ('Lemper Ayam','Ketan isi ayam suwir',8000,1), ('Risoles Mayo','Risoles isi ragout & mayo',4000,2), ('Pastel','Pastel isi sayur',3500,3),
          ('Kue Lumpur','Kue lumpur kentang',3000,4), ('Bolu Pandan','Bolu lembut rasa pandan',3000,5), ('Sus Vla','Kue sus isi vla',3500,6),
          ('Martabak Mini','Martabak telur ukuran mini',4000,7)) AS v(name,note,price,sort)
  WHERE slug='isi-snack';
INSERT INTO menu_items (category_id,name,note,price,unit,sort) SELECT id,v.name,v.note,v.price,'/pcs',v.sort FROM categories,
  (VALUES ('Air Mineral','Air mineral cup (Cleo)',4000,1), ('Teh Kotak','Teh manis dalam kemasan',3500,2),
          ('Susu Kotak','Susu UHT kemasan kecil',4500,3), ('Jus Buah','Jus buah botol kecil',5000,4)) AS v(name,note,price,sort)
  WHERE slug='isi-minuman';
INSERT INTO menu_items (category_id,name,note,price,unit,sort) SELECT id,v.name,v.note,v.price,'/pcs',v.sort FROM categories,
  (VALUES ('Apel Fuji','Apel segar pilihan',7000,1), ('Jeruk Mandarin','Jeruk manis dan segar',6000,2), ('Pisang Cavendish','Pisang segar pilihan',5000,3)) AS v(name,note,price,sort)
  WHERE slug='isi-buah';

-- Data pengiriman & pembayaran pada pesanan. total = subtotal menu + ongkir (yang dibayar pelanggan).
ALTER TABLE orders
  ADD COLUMN event_at       TIMESTAMPTZ,
  ADD COLUMN address        TEXT NOT NULL DEFAULT '',
  ADD COLUMN address_note   TEXT NOT NULL DEFAULT '',
  ADD COLUMN courier        TEXT NOT NULL DEFAULT '',
  ADD COLUMN distance_km    REAL NOT NULL DEFAULT 0 CHECK (distance_km >= 0),
  ADD COLUMN shipping_fee   INT  NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  ADD COLUMN payment_method TEXT NOT NULL DEFAULT '',
  ADD COLUMN updated_at     TIMESTAMPTZ NOT NULL DEFAULT now();

-- Status lama (baru/diproses/selesai/batal) → 5 tahap desain + batal.
ALTER TABLE orders DROP CONSTRAINT orders_status_check;
UPDATE orders SET status = CASE status WHEN 'baru' THEN 'diterima' WHEN 'diproses' THEN 'disiapkan' ELSE status END;
ALTER TABLE orders ALTER COLUMN status SET DEFAULT 'diterima';
ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('diterima', 'dibayar', 'disiapkan', 'dikirim', 'selesai', 'batal'));
CREATE INDEX orders_status_idx ON orders (status);
