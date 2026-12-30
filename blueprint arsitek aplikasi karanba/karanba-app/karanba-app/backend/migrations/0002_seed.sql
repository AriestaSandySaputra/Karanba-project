-- Data awal: diambil dari website statis Karanba (assets/data.js).
-- (Transaksi ditangani oleh migrator, jadi tidak ada BEGIN/COMMIT di sini.)
-- Foto lama diasumsikan ada di folder uploads/ (salin isi folder Foto lama ke sana).


INSERT INTO categories (slug,title,description,sort) VALUES ('snack-box','Snack Box','Cocok untuk meeting, seminar, dan berbagai acara.',1) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (slug,title,description,sort) VALUES ('lunch-box','Lunch Box','Hidangan lengkap dan praktis untuk makan siang bersama.',2) ON CONFLICT (slug) DO NOTHING;
INSERT INTO categories (slug,title,description,sort) VALUES ('hampers','Hampers','Bingkisan penuh perhatian untuk orang-orang tersayang.',3) ON CONFLICT (slug) DO NOTHING;

INSERT INTO photos (kind,path) VALUES ('logo','logo/EHI.png') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('logo','logo/fastrata_logo.png') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('logo','logo/kapal_api.png') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('logo','logo/kemendag.svg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('logo','logo/morula.svg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('logo','logo/pupr.png') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('logo','logo/sequis.svg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('logo','logo/wkc.png') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','Launch_box1.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','Launch_box2.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','Launch_box3.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','Launch_box4.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','Launch_box5.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','Launch_box6.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','hampers1.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','hampers2.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','hampers3.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','hampers4.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','hampers5.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','hampers6.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','snackbox1.JPG') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','snackbox2.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','snackbox3.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','snackbox4.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','snackbox5.jpg') ON CONFLICT (path) DO NOTHING;
INSERT INTO photos (kind,path) VALUES ('menu','snackbox6.jpg') ON CONFLICT (path) DO NOTHING;

INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Snack Box A','["Risoles ragout", "Lemper ayam", "Brownies kukus", "Air mineral"]'::jsonb,'Bisa di-custom sesuai kebutuhan',25000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='snackbox1.JPG'),1 FROM categories WHERE slug='snack-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Snack Box B','["Pastel goreng", "Kue lapis", "Puding cokelat", "Air mineral"]'::jsonb,'Bisa di-custom sesuai kebutuhan',30000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='snackbox2.jpg'),2 FROM categories WHERE slug='snack-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Snack Box C','["Sosis solo", "Dadar gulung", "Bolu pandan", "Teh kotak"]'::jsonb,'Bisa di-custom sesuai kebutuhan',20000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='snackbox3.jpg'),3 FROM categories WHERE slug='snack-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Snack Box Premium','["Croissant isi ayam", "Cheese roll", "Muffin cokelat", "Jus kemasan"]'::jsonb,'Bisa di-custom sesuai kebutuhan',40000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='snackbox4.jpg'),4 FROM categories WHERE slug='snack-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Snack Box Manis','["Brownies", "Donat mini", "Cookies", "Puding"]'::jsonb,'Bisa di-custom sesuai kebutuhan',35000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='snackbox5.jpg'),5 FROM categories WHERE slug='snack-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Snack Box Gurih','["Risoles", "Pastel", "Lumpia", "Sosis solo"]'::jsonb,'Bisa di-custom sesuai kebutuhan',45000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='snackbox6.jpg'),6 FROM categories WHERE slug='snack-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Nasi Ayam Goreng','["Nasi putih", "Ayam goreng", "Tumis sayur", "Sambal", "Buah"]'::jsonb,'Bisa di-custom sesuai kebutuhan',50000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='Launch_box1.jpg'),1 FROM categories WHERE slug='lunch-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Nasi Ayam Bakar','["Nasi putih", "Ayam bakar", "Lalapan", "Sambal", "Buah"]'::jsonb,'Bisa di-custom sesuai kebutuhan',55000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='Launch_box2.jpg'),2 FROM categories WHERE slug='lunch-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Nasi Kuning Box','["Nasi kuning", "Ayam suwir", "Telur balado", "Perkedel", "Kering tempe"]'::jsonb,'Bisa di-custom sesuai kebutuhan',60000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='Launch_box3.jpg'),3 FROM categories WHERE slug='lunch-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Nasi Rendang','["Nasi putih", "Rendang sapi", "Daun singkong", "Sambal"]'::jsonb,'Bisa di-custom sesuai kebutuhan',65000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='Launch_box4.jpg'),4 FROM categories WHERE slug='lunch-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Nasi Ikan Dori','["Nasi putih", "Dori goreng tepung", "Sayur", "Sambal matah"]'::jsonb,'Bisa di-custom sesuai kebutuhan',70000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='Launch_box5.jpg'),5 FROM categories WHERE slug='lunch-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Nasi Katsu','["Nasi putih", "Chicken katsu", "Salad", "Saus katsu"]'::jsonb,'Bisa di-custom sesuai kebutuhan',60000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='Launch_box6.jpg'),6 FROM categories WHERE slug='lunch-box';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Hampers Mini','["Cookies 1 toples", "Teh celup", "Kartu ucapan"]'::jsonb,'Bisa di-custom sesuai kebutuhan',70000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='hampers1.jpg'),1 FROM categories WHERE slug='hampers';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Hampers Cokelat','["Brownies", "Cokelat batang", "Susu kotak", "Kartu ucapan"]'::jsonb,'Bisa di-custom sesuai kebutuhan',80000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='hampers2.jpg'),2 FROM categories WHERE slug='hampers';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Hampers Hari Raya','["Kue kering 3 toples", "Sirup", "Kartu ucapan"]'::jsonb,'Bisa di-custom sesuai kebutuhan',71000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='hampers3.jpg'),3 FROM categories WHERE slug='hampers';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Hampers Ulang Tahun','["Cupcake", "Cookies", "Balon", "Kartu ucapan"]'::jsonb,'Bisa di-custom sesuai kebutuhan',81000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='hampers4.jpg'),4 FROM categories WHERE slug='hampers';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Hampers Corporate','["Snack premium", "Kopi sachet", "Tote bag", "Kartu nama"]'::jsonb,'Bisa di-custom sesuai kebutuhan',75000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='hampers5.jpg'),5 FROM categories WHERE slug='hampers';
INSERT INTO menu_items (category_id,name,contents,note,price,unit,price_from,status,photo_id,sort) SELECT id,'Hampers Teman Kopi','["Kopi", "Cookies", "Granola", "Gula aren"]'::jsonb,'Bisa di-custom sesuai kebutuhan',85000,'/box',false,'aktif',(SELECT id FROM photos WHERE path='hampers6.jpg'),6 FROM categories WHERE slug='hampers';

INSERT INTO customers (name,row_no,photo_id,sort) VALUES ('Fastrata Buana',1,(SELECT id FROM photos WHERE path='logo/fastrata_logo.png'),1);
INSERT INTO customers (name,row_no,photo_id,sort) VALUES ('Kapal Api Group',1,(SELECT id FROM photos WHERE path='logo/kapal_api.png'),2);
INSERT INTO customers (name,row_no,photo_id,sort) VALUES ('Exeins Health Initiatives',1,(SELECT id FROM photos WHERE path='logo/EHI.png'),3);
INSERT INTO customers (name,row_no,photo_id,sort) VALUES ('Kementerian PUPR',2,(SELECT id FROM photos WHERE path='logo/pupr.png'),4);
INSERT INTO customers (name,row_no,photo_id,sort) VALUES ('Sequis Life',2,(SELECT id FROM photos WHERE path='logo/sequis.svg'),5);
INSERT INTO customers (name,row_no,photo_id,sort) VALUES ('Morula IVF Jakarta',2,(SELECT id FROM photos WHERE path='logo/morula.svg'),6);
INSERT INTO customers (name,row_no,photo_id,sort) VALUES ('Wijaya Kusuma Contractor',2,(SELECT id FROM photos WHERE path='logo/wkc.png'),7);
INSERT INTO customers (name,row_no,photo_id,sort) VALUES ('Kementerian Perdagangan RI',2,(SELECT id FROM photos WHERE path='logo/kemendag.svg'),8);

INSERT INTO settings (key,value) VALUES ('wa_template','') ON CONFLICT (key) DO NOTHING;

