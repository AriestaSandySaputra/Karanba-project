// ============================================================================
// DATA MENU (sementara/statis)
// ----------------------------------------------------------------------------
// Di produksi, data ini TIDAK disimpan di frontend. Data diambil dari backend Go:
//   GET /api/v1/menu   → backend/internal/handler/menu_handler.go
//                        (sumber data: tabel PostgreSQL boxes, items, lunch_boxes, dst.)
// File ini hanya dipakai selama backend belum siap, lewat js/api.js.
// Harga yang ditandai "contoh" perlu diganti dengan harga asli.
// ============================================================================

export const SNACK_BOXES = [
  { id: 'ekonomis', label: 'Box Ekonomis', cap: 4, drinkName: 'Cleo', drinkIds: ['cleo'], price: 800, bg: '#C49A6C', st: '#F5E3A8' },
  { id: 'big', label: 'Big Box', cap: 5, drinkName: 'air mineral', drinkIds: ['cleo'], price: 2300, bg: '#FFFFFF', st: '#F2C14E' },
  { id: 'elegant', label: 'Box Elegant', cap: 4, drinkName: 'air minum', drinkIds: null, price: 1700, bg: 'linear-gradient(#F6F1E4 60%, #2E9C8A 60%)', st: '#B9D9C9' },
  { id: 'premium', label: 'Box Premium', cap: 6, drinkName: 'air minum', drinkIds: null, price: 1000, bg: 'linear-gradient(#FFFFFF 38%, #E8C6D1 38%, #E8C6D1 64%, #FFFFFF 64%)', st: '#FFFFFF' }
];

// [id, nama, kategori, harga, deskripsi]
export const SNACK_ITEMS = [
  ['lemper', 'Lemper Ayam', 'snack', 8000, 'Ketan isi ayam suwir'],
  ['risol', 'Risoles Mayo', 'snack', 4000, 'Risoles isi ragout & mayo'], // contoh
  ['pastel', 'Pastel', 'snack', 3500, 'Pastel isi sayur'], // contoh
  ['lumpur', 'Kue Lumpur', 'snack', 3000, 'Kue lumpur kentang'], // contoh
  ['bolu', 'Bolu Pandan', 'snack', 3000, 'Bolu lembut rasa pandan'], // contoh
  ['sus', 'Sus Vla', 'snack', 3500, 'Kue sus isi vla'], // contoh
  ['martabak', 'Martabak Mini', 'snack', 4000, 'Martabak telur ukuran mini'], // contoh
  ['cleo', 'Air Mineral', 'minuman', 4000, 'Air mineral cup (Cleo)'],
  ['teh', 'Teh Kotak', 'minuman', 3500, 'Teh manis dalam kemasan'], // contoh
  ['susu', 'Susu Kotak', 'minuman', 4500, 'Susu UHT kemasan kecil'], // contoh
  ['jus', 'Jus Buah', 'minuman', 5000, 'Jus buah botol kecil'], // contoh
  ['apel', 'Apel Fuji', 'buah', 7000, 'Apel segar pilihan'],
  ['jeruk', 'Jeruk Mandarin', 'buah', 6000, 'Jeruk manis dan segar'],
  ['pisang', 'Pisang Cavendish', 'buah', 5000, 'Pisang segar pilihan']
].map(([id, label, cat, price, desc]) => ({ id, label, cat, price, desc }));

const P1_BEEF = ['Daging sapi lada hitam', 'Daging sapi balado', 'Semur daging sapi', 'Oseng mercon daging sapi', 'Beef teriyaki', 'Rendang', 'Beef yakiniku', 'Oseng daging sapi kecap'];
const P1_AYAM = ['Ayam goreng mentega', 'Ayam bakar kecap', 'Ayam teriyaki', 'Ayam fillet lada hitam', 'Ayam goreng sambal cabe ijo', 'Ayam goreng lengkuas', 'Ayam fillet tepung asam manis', 'Ayam suwir balado kemangi', 'Ayam cah saus tiram', 'Ayam kecap / semur', 'Ayam rica-rica'];
const P1_BENTO = ['Ayam goreng lengkuas', 'Ayam goreng mentega', 'Ayam fillet teriyaki', 'Ayam fillet lada hitam', 'Ayam goreng sambal cabe ijo', 'Ayam fillet goreng tepung asam manis', 'Ayam suwir balado kemangi', 'Ayam cah saus tiram', 'Ayam kecap / semur', 'Ayam rica-rica'];
const P2_STD = ['Tumis tempe + kacang panjang', 'Mie goreng dan bakso', 'Rollade asam manis', 'Sambel goreng kentang', 'Telor balado', 'Semur tahu', 'Tumis buncis + bakso/ayam', 'Sayur labu siam udang', 'Kangkung cah ayam bawang putih'];
const P2_BENTO = ['Tumis tempe + kacang panjang', 'Bihun goreng dan bakso', 'Rollade asam manis', 'Tempe + tahu goreng + bakwan', 'Sambel goreng kentang', 'Telor balado', 'Semur tahu', 'Tumis buncis + bakso/ayam', 'Sayur labu siam udang', 'Kangkung cah ayam bawang putih'];
const NASI_SWAP = [['Nasi putih', 0], ['Nasi uduk', 1500], ['Nasi goreng', 1500], ['Nasi jeruk', 1500]];
const EXTRA = [['Sticker custom 10 cm', 1000, 'Pesan min. H-7'], ['Belt custom', 1000, 'Pesan min. H-7']];
const ADD_STD = [['Buah jeruk / pisang ambon', 8000], ['Puding', 7000], ['Air mineral 600 ml', 5000], ['Air mineral gelas', 1000], ['Botol Aqua 330 ml', 4000], ['Botol Aqua 600 ml', 6000]].concat(EXTRA);
const ADD_BENTO = [['Susu UHT 110 ml', 7500], ['Yakult', 3000]].concat(EXTRA);
const ADD_NK = [['Sambal', 1500], ['Kerupuk udang', 2000], ['Buah jeruk / pisang ambon', 8000], ['Puding', 7000]].concat(EXTRA);
const ADD_BDAY = [['Susu UHT 110 ml', 7500], ['Yakult', 5000]].concat(EXTRA);
const ch = (key, title, pick, options) => ({ key, title, pick, options });
const NK_FIX = ['Nasi kuning', 'Tempe orek', 'Mie goreng'];

export const LUNCH_BOXES = [
  { id: 'delight', group: 'Nasi Box', label: 'Delight Box', price: 35000, desc: 'Nasi + 1 lauk daging + 1 pendamping', fixed: ['Nasi putih', 'Kerupuk', 'Sambal', 'Tahu + tempe goreng / bakwan'], choices: [ch('p1', 'Pilihan 1 · lauk daging', 1, P1_BEEF), ch('p2', 'Pilihan 2 · pendamping', 1, P2_STD)], nasi: NASI_SWAP, add: ADD_STD },
  { id: 'signature', group: 'Nasi Box', label: 'Signature Box', price: 33000, desc: 'Nasi + 1 lauk ayam + 2 pendamping', fixed: ['Nasi putih', 'Kerupuk', 'Sambal'], choices: [ch('p1', 'Pilihan 1 · lauk ayam', 1, P1_AYAM), ch('p2', 'Pilihan 2 · pendamping', 2, P2_STD)], nasi: NASI_SWAP, add: ADD_STD },
  { id: 'regular', group: 'Nasi Box', label: 'Regular Box', price: 28000, desc: 'Nasi + 1 lauk ayam + 1 pendamping', fixed: ['Nasi putih', 'Kerupuk', 'Sambal'], choices: [ch('p1', 'Pilihan 1 · lauk ayam', 1, P1_AYAM), ch('p2', 'Pilihan 2 · pendamping', 1, P2_STD)], nasi: NASI_SWAP, add: ADD_STD },
  { id: 'bento', group: 'Bento', label: 'Bento', price: 26000, desc: 'Nasi + 1 lauk ayam + 1 pendamping', fixed: ['Nasi putih', 'Sambal / sauce'], choices: [ch('p1', 'Pilihan 1 · lauk ayam', 1, P1_BENTO), ch('p2', 'Pilihan 2 · pendamping', 1, P2_BENTO)], nasi: NASI_SWAP, add: ADD_BENTO },
  { id: 'nka', group: 'Nasi Kuning', label: 'Nasi Kuning A', price: 36000, desc: 'Semur daging / rendang, tempe orek, mie goreng', fixed: NK_FIX, choices: [ch('lauk', 'Lauk utama', 1, ['Semur daging', 'Rendang'])], add: ADD_NK },
  { id: 'nkb', group: 'Nasi Kuning', label: 'Nasi Kuning B', price: 32000, desc: 'Ayam lengkuas / serundeng + telur atau kentang ati', fixed: NK_FIX, choices: [ch('lauk', 'Lauk ayam', 1, ['Ayam goreng lengkuas', 'Ayam goreng serundeng']), ch('pel', 'Pelengkap', 1, ['Telur iris', 'Telur rebus', 'Telur balado', 'Sambal goreng kentang ati'])], add: ADD_NK },
  { id: 'nkc', group: 'Nasi Kuning', label: 'Nasi Kuning C', price: 25000, desc: 'Ayam lengkuas / serundeng, tempe orek, mie goreng', fixed: NK_FIX, choices: [ch('lauk', 'Lauk ayam', 1, ['Ayam goreng lengkuas', 'Ayam goreng serundeng'])], add: ADD_NK },
  { id: 'bda', group: 'Paket Ulang Tahun', label: "Paket B'day A", price: 26000, desc: 'Nasi kuning, lauk, tempe orek, telur iris, susu UHT', fixed: ['Nasi kuning', 'Tempe orek', 'Telur iris', 'Susu UHT 110 ml'], choices: [ch('lauk', 'Lauk', 1, ['Chicken katsu', 'Ayam goreng', 'Rolade'])], add: ADD_BDAY },
  { id: 'bdb', group: 'Paket Ulang Tahun', label: "Paket B'day B", price: 22000, desc: 'Nasi kuning, lauk, tempe orek, mie goreng', fixed: ['Nasi kuning', 'Tempe orek', 'Mie goreng'], choices: [ch('lauk', 'Lauk', 1, ['Chicken katsu', 'Ayam goreng', 'Rolade'])], add: ADD_BDAY },
  { id: 'bdc', group: 'Paket Ulang Tahun', label: "Paket B'day C", price: 17000, desc: 'Nasi kuning, telur iris, tempe orek', fixed: ['Nasi kuning', 'Telur iris', 'Tempe orek'], choices: [], add: ADD_BDAY },
  { id: 'tumpeng', group: 'Tumpeng Mini', label: 'Tumpeng Mini', price: 38500, desc: 'Tumpeng pribadi dengan 5 lauk pilihan', include: 'termasuk sendok, tissue & wadah', fixed: ['Sendok, tissue & wadah tumpeng mini'],
    choices: [ch('ayam', 'Lauk ayam', 1, ['Ayam goreng lengkuas', 'Ayam filet asam manis', 'Ayam filet teriyaki']), ch('kentang', 'Kentang', 1, ['Sambel goreng kentang', 'Perkedel']), ch('sayur', 'Sayur / tumisan', 1, ['Tempe orek', 'Tumis buncis', 'Bihun goreng']), ch('telur', 'Telur', 1, ['Telor balado', 'Telur dadar iris']), ch('pel', 'Pelengkap', 1, ['Kerupuk', 'Lalapan'])],
    nasi: [['Nasi kuning', 0], ['Nasi putih', 0], ['Nasi uduk', 0], ['Nasi jeruk', 0]], nasiTitle: 'Pilihan nasi', add: EXTRA }
];

// Tarif kurir CONTOH. Di produksi, ongkir diambil dari API kurir oleh backend:
//   POST /api/v1/shipping/quote → backend/internal/integration/{lalamove,gosend,grab}.go
export const COURIERS = [
  { id: 'lalamove', label: 'Lalamove', sub: 'Mobil · muat banyak box', mark: 'L', color: '#F16622', base: 30000, perKm: 4500, speed: 3 },
  { id: 'gojek', label: 'GoSend (Gojek)', sub: 'Motor · Instant', mark: 'G', color: '#00880F', base: 12000, perKm: 2500, speed: 2.5 },
  { id: 'grab', label: 'GrabExpress', sub: 'Motor · Instant', mark: 'G', color: '#00804A', base: 12000, perKm: 2600, speed: 2.5 }
];

export const PAY_METHODS = [
  ['va', 'Virtual Account', 'BCA, Mandiri, BNI, BRI'],
  ['qris', 'QRIS', 'Semua e-wallet & m-banking'],
  ['card', 'Kartu kredit / debit', 'Visa, Mastercard']
];

export const STORE = {
  name: 'Dapur Karanba',
  area: 'Ciracas, Jakarta Timur, DKI Jakarta',
  whatsapp: '6289613042484',
  whatsappText: '0896-1304-2484',
  hours: '07.00 – 21.00 WIB'
};
