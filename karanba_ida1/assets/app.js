document.getElementById('year').textContent = new Date().getFullYear();

// Seamless 5-Photo Hero Slideshow (Alternating Zoom In & Zoom Out)
(function initHeroSlideshow() {
    const slideMeta = {
        id: [
            { label: "Karanba Signature", caption: "Snack Box & Sajian Rumahan" },
            { label: "Pilihan Favorit Acara", caption: "Lunch Box Hangat & Komplit" },
            { label: "Hantaran & Bingkisan", caption: "Hampers Estetik Siap Berbagi" },
            { label: "Bahan Segar Pilihan", caption: "Cita Rasa Rumahan Higienis" },
            { label: "Momen Spesial Anda", caption: "Dikemas Rapi untuk Setiap Acara" }
        ],
        en: [
            { label: "Karanba Signature", caption: "Snack Boxes & Homemade Bites" },
            { label: "Event Favorite", caption: "Hearty & Balanced Lunch Boxes" },
            { label: "Thoughtful Gifting", caption: "Curated Hampers Ready to Share" },
            { label: "Fresh Ingredients", caption: "Hygienic Homemade Flavors" },
            { label: "Every Occasion", caption: "Neatly Packed for Your Event" }
        ]
    };

    const imgs = Array.from(document.querySelectorAll('#hero-slideshow-stage .hero-slide-img'));
    const fills = Array.from(document.querySelectorAll('.hero-progress-fill'));
    const labelEl = document.getElementById('hero-slide-label');
    const captionEl = document.getElementById('hero-slide-caption');
    const toggleIcon = document.getElementById('hero-toggle-icon');

    if (!imgs.length) return;

    const SLIDE_DURATION = 5000;
    let currentIndex = 0;
    let isPaused = false;
    let timerId = null;

    function getCurrentLang() {
        return document.documentElement.lang === 'en' ? 'en' : 'id';
    }

    function applyZoomAnimation(img, index, restart) {
        img.classList.remove('is-zoom-in', 'is-zoom-out', 'is-paused');
        if (restart) {
            void img.offsetWidth;
        }
        const mode = index % 2 === 0 ? 'is-zoom-in' : 'is-zoom-out';
        img.classList.add(mode);
        if (isPaused) {
            img.classList.add('is-paused');
        }
    }

    function renderSlide(index, restartAnim = true) {
        currentIndex = ((index % imgs.length) + imgs.length) % imgs.length;

        imgs.forEach((img, idx) => {
            if (idx === currentIndex) {
                img.classList.remove('opacity-0', 'z-0');
                img.classList.add('opacity-100', 'z-10');
                applyZoomAnimation(img, idx, restartAnim);
            } else {
                img.classList.remove('opacity-100', 'z-10', 'is-zoom-in', 'is-zoom-out', 'is-paused');
                img.classList.add('opacity-0', 'z-0');
            }
        });

        fills.forEach((fill, idx) => {
            fill.style.width = idx <= currentIndex ? '100%' : '0%';
        });

        const lang = getCurrentLang();
        const metaList = slideMeta[lang] || slideMeta.id;
        const currentMeta = metaList[currentIndex] || metaList[0];
        if (labelEl) labelEl.textContent = currentMeta.label;
        if (captionEl) captionEl.textContent = currentMeta.caption;
    }

    function startTimer() {
        clearInterval(timerId);
        if (!isPaused) {
            timerId = setInterval(() => {
                renderSlide(currentIndex + 1, true);
            }, SLIDE_DURATION);
        }
    }

    window.goToHeroSlide = function(index) {
        renderSlide(index, true);
        startTimer();
    };

    window.toggleHeroSlideshow = function() {
        isPaused = !isPaused;
        const activeImg = imgs[currentIndex];
        if (activeImg) {
            activeImg.classList.toggle('is-paused', isPaused);
        }
        if (toggleIcon) {
            toggleIcon.querySelector('use').setAttribute('href', isPaused ? '#i-play' : '#i-pause');
        }
        startTimer();
    };

    window.syncHeroSlideLang = function() {
        renderSlide(currentIndex, false);
    };

    // Stop the timer while the tab is hidden (saves battery/CPU on phones)
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) { clearInterval(timerId); } else { startTimer(); }
    });

    renderSlide(0, true);
    startTimer();
})();

// Translations Dictionary (Marketing-tuned English & Natural Indonesian)
const translations = {
    id: {
        page_title: "Karanba | Snack Box, Lunch Box & Hampers Jakarta",
        announcement: "Menerima Pesanan Snack Box, Lunch Box & Hampers Spesial Acara Kantor, Syukuran & Hari Raya!",
        nav_home: "Beranda",
        nav_about: "Tentang Kami",
        nav_menu: "Katalog Produk",
        nav_reviews: "Ulasan Google",
        nav_faq: "FAQ",
        nav_clients: "Our Loyal Customer",
        nav_social: "Social Media",
        mobile_lang_label: "Bahasa / Language",
        cta_ask_admin: "Tanya Admin",
        cta_wa: "Tanya Admin via WhatsApp",
        cta_catalog: "Lihat Produk",
        cta_order_wa: "Pesan via WhatsApp",
        hero_rating: "Rating 5.0 di Google Review",
        hero_headline: 'Spread Love Through Taste dengan <span class="italic font-bold text-maroon-700 underline decoration-amber-500 decoration-wavy decoration-2">Sajian Terbaik</span> Karanba.',
        hero_subheadline: 'Spesialis penyedia <strong class="text-maroon-800 font-bold">Snack Box, Lunch Box, dan Hampers</strong> bernutrisi, higienis, dan dikemas elegan. Solusi terbaik untuk <span class="text-amber-800 font-semibold">acara kantor, rapat, arisan, hingga hantaran hari istimewa</span>.',
        about_eyebrow: "TENTANG KAMI",
        about_headline: 'Sajian rumahan &amp; <span class="italic font-semibold text-maroon-700">hantaran berkesan.</span>',
        about_lead: "Karanba hadir dengan racikan rumahan berkualitas, bahan segar pilihan, dan pengemasan rapi untuk setiap momen. Bagi kami, setiap porsi adalah cara menghadirkan kehangatan dan membangun kepercayaan jangka panjang.",
        about_pillar_title: "pilar sajian",
        about_pillar_sub: "Snack box, lunch box, hampers",
        about_col1_heading: "KUALITAS &amp; PENGEMASAN",
        about_col1_i1: "Bahan segar &amp; higienis",
        about_col1_i2: "Cita rasa rumahan pas",
        about_col1_i3: "Kemasan rapi &amp; siap saji",
        about_col2_heading: "KEBUTUHAN ACARA &amp; GIFTING",
        about_col2_i1: "Rapat &amp; seminar kantor",
        about_col2_i2: "Syukuran &amp; kumpul keluarga",
        about_col2_i3: "Hampers hari raya &amp; bingkisan",
        about_stat1_title: "klien instansi &amp; korporasi",
        about_stat1_sub: "Instansi, kampus, perusahaan",
        about_stat2_title: "Mulai melayani",
        about_stat2_sub: "Berbasis di Ciracas, Jakarta Timur",
        menu_badge: "Produk Unggulan",
        menu_title: "Katalog Layanan Karanba",
        menu_desc: "Pilihan menu higienis, dibuat dengan bahan segar pilihan, dan dikemas siap saji untuk melengkapi acara Anda.",
        filter_all: "Semua Produk",
        card1_tag: "Praktis & Higienis",
        card1_title: "Snack Box Premium",
        card1_desc: "Kombinasi pilihan kue manis dan gurih rumahan berkualitas tinggi, dikemas rapi lengkap dengan air mineral. Sangat tepat untuk seminar, rapat, atau acara keluarga.",
        card1_b1: "Lemper Ayam / Risoles Mayonaise",
        card1_b2: "Bolu Kukus / Pie Buah Segar",
        card1_b3: "Pilihan 2 Kue, 3 Kue, atau Custom",
        card1_note: "Custom sesuai budget",
        card2_tag: "Favorit Acara",
        card2_title: "Lunch Box Premium",
        card2_desc: "Paket makan siang komplit dengan nasi hangat, olahan ayam bakar/goreng rempah, lauk pendamping, tumisan segar, dan sambal khas Karanba yang lezat.",
        card2_b1: "Ayam Bakar Madu / Ayam Lengkuas",
        card2_b2: "Orek Tempe & Tahu Goreng",
        card2_b3: "Sambal Terasi & Kerupuk Renyah",
        card2_note: "Custom lauk pilihanmu",
        card3_tag: "Eksklusif & Elegant",
        card3_title: "Hampers Spesial Acara",
        card3_desc: "Bingkisan cantik berisi kue bolu premium, kukis rumahan, atau tumpeng hantaran estetik. Dilengkapi box pita dan ucapan khusus untuk kerabat & kolega.",
        card3_b1: "Bolu Keju / Bolu Gulung Lembut",
        card3_b2: "Box Exclusive + Kartu Ucapan Custom",
        card3_b3: "Cocok Untuk Hari Raya & Event Spesial",
        card3_note: "Kemasan Premium",
        custom_banner_title: "Punya Budget Khusus untuk Acara Anda?",
        custom_banner_desc: 'Kami siap bantu menyesuaikan variasi menu <span class="text-maroon-800 font-semibold">Snack Box, Lunch Box, atau Hampers</span> sesuai budget Anda.',
        reviews_badge: "Ulasan Google Maps Official",
        reviews_title: "Apa Kata Pelanggan Karanba?",
        rating_label: "Rating Kepuasan",
        reviews_all_link: "Lihat Seluruh Ulasan di Google Maps",
        rev1_quote: '"Pesen 3 jenis snack dari karanba buat acara kantor, snacknya enak-enak, dan terjangkau harganya untuk ukuran jakarta, pengirimannya juga tepat waktu. Terima kasih ya sukses selalu"',
        rev1_meta: "Pemesanan: Snack Box untuk meeting kantor",
        rev2_quote: '"Hampers bolu marmer dan cookies dari Karanba estetik banget kemasannya. Penerima suka sekali karena bolunya empuk wangi butter alami dan rasanya pas nggak kemanisan."',
        rev2_meta: "Pemesanan: Snackbox untuk meeting kantor",
        rev3_quote: '"Rasa enak , admin fast respon, pengantaran tepat waktu."',
        rev3_meta: "Pemesanan: Snack Box akad",
        rev4_quote: '"Kuenya enak2, bervariasi ada jajanan pasar juga dan harga terjangkau. Selain itu untuk paket hampers lebaran ada juga, yg pernah aku pesen yaitu brownies hampers, pie buah, bolu kukus brownies. Untuk paket hampers lebaran, cantik bgt dekorasi dan packagingnya, kuenya juga lembut. Alhamdulillah, terimakasih karanba 😍🙏🏻"',
        rev4_meta: "Pemesanan: Hampers lebaran",
        rev5_quote: '"Snack box worth it, 15 ribu bisa dapet 3 items dan pastinya enak-enak semua. kakaknya juga ramah dan komunikatif, recommended untuk yang lagi snack box area jakarta timur."',
        rev5_meta: "Pemesanan: Snack Box Meeting",
        rev6_quote: '"Kami sangat puas dengan pelayanan dan kualitas Katering KARANBA. Makanannya lezat, tampilannya elegan, dan sangat cocok untuk acara formal maupun buka bersama. Pelayanannya profesional dan tepat waktu. Sangat direkomendasikan!"',
        rev6_meta: "Pemesanan: Snack box & Lunch box meeting",
        bottom_cta_title: 'Siap Menghidangkan <span class="italic text-amber-300">Cita Rasa Rumahan Spesial</span> di Acara Anda?',
        bottom_cta_desc: 'Hubungi tim Karanba sekarang untuk pemesanan <span class="text-amber-200 font-semibold">Snack Box, Lunch Box, atau Hampers</span> pilihan Anda.',
        faq_title: "Pertanyaan yang Sering Diajukan Customer Kami",
        faq_desc: "Belum menemukan jawabannya? Tanyakan langsung ke admin kami via WhatsApp.",
        faq1_q: "Bagaimana cara memesan di Karanba?",
        faq1_a: 'Klik tombol "Tanya Admin" atau "Pesan via WhatsApp" di halaman ini, lalu sampaikan jenis pesanan, jumlah porsi, tanggal, dan alamat pengiriman. Admin kami akan membantu menyusun pesananmu.',
        faq2_q: "Apa saja yang bisa dipesan?",
        faq2_a: "Karanba menyediakan Snack Box, Lunch Box, dan Hampers untuk berbagai acara seperti rapat kantor, seminar, arisan, syukuran, dan Hari Raya.",
        faq3_q: "Apakah menu dan isinya bisa disesuaikan dengan budget?",
        faq3_a: "Bisa. Variasi menu Snack Box, Lunch Box, maupun Hampers dapat disesuaikan dengan budget dan kebutuhan acaramu. Sampaikan saja ke admin kami.",
        faq4_q: "Apakah bisa pesan dadakan?",
        faq4_a: "Belum kak, karanba belum ready stock ya. Untuk pemesanan sangat disarankan H-1 hari (18 jam). Jika jumlah order banyak bisa jauh-jauh hari dan bisa di diskusikan dengan admin.",
        faq5_q: "Berapa minimal pemesanan dan kapan sebaiknya memesan?",
        faq5_a: "Minimal order 15 pax untuk snack box dan lunch box. untuk hampers dan kue besar bisa satuan. Untuk pemesanan baiknya H-1 maksimal. Hubungi admin via WhatsApp dengan tanggal acaramu untuk info terbaru.",
        faq6_q: "Apakah bisa dikirim ke lokasi acara dan berapa biayanya?",
        faq6_a: "Pengiriman tersedia. Jangkauan dan biaya antar menyesuaikan lokasi, jadi mohon kirim alamat acaramu ke admin untuk dicek. dan ada diskon ongkir untuk pemesanan minimal 100 pax atau invoice sebesar 1 juta rupiah.",
        faq7_q: "Jam berapa admin Karanba melayani?",
        faq7_a: "Kami buka setiap hari pukul 07.00 - 21.00 WIB.",
        faq8_q: "Varian apa yang paling diminati?",
        faq8_a: "Silahkan tanyakan ke admin untuk varian favourite pelanggan di karanba.",
        clients_desc: 'Pengalaman kami tumbuh bersama instansi pemerintah, perguruan tinggi, dan perusahaan yang mempercayakan kebutuhan konsumsi acaranya kepada <strong class="text-maroon-800 font-bold">Karanba</strong>.',
        clients_stat: "Klien instansi &amp;<br>korporasi",
        ig_follow_label: "Follow kami!",
        ig_subtitle: 'Intip katalog pesanan terbaru, <span class="text-maroon-800 font-semibold">snack box, lunch box, &amp; hampers</span> sebelum Anda pesan.',
        ig_follow_btn: "Follow",
        footer_desc: "Penyedia Snack Box, Lunch Box, dan Hampers rumahan berkualitas premium, 100% halal, higienis, dan lezat. Spread love through taste.",
        footer_cc_title: "Customer Center",
        footer_wa_text: "0896-1304-2484 (Tanya Admin)",
        footer_hours: "Buka Setiap Hari: 07.00 - 21.00 WIB",
        footer_follow: "Ikuti Kami",
        footer_rights: "All rights reserved."
    },
    en: {
        page_title: "Karanba | Snack Box, Lunch Box & Hampers Jakarta",
        announcement: "Now Booking Snack Boxes, Lunch Boxes & Gift Hampers for Office Events, Gatherings & Festive Seasons!",
        nav_home: "Home",
        nav_about: "About Us",
        nav_menu: "Menu Catalog",
        nav_reviews: "Google Reviews",
        nav_faq: "FAQ",
        nav_clients: "Our Loyal Clients",
        nav_social: "Social Media",
        mobile_lang_label: "Language / Bahasa",
        cta_ask_admin: "Chat With Us",
        cta_wa: "Order via WhatsApp",
        cta_catalog: "Explore Menu",
        cta_order_wa: "Order on WhatsApp",
        hero_rating: "5.0 Rating on Google Reviews",
        hero_headline: 'Spread Love Through Taste with Karanba’s <span class="italic font-bold text-maroon-700 underline decoration-amber-500 decoration-wavy decoration-2">Signature Bites</span>.',
        hero_subheadline: 'Curated <strong class="text-maroon-800 font-bold">Snack Boxes, Lunch Boxes, and Hampers</strong> crafted fresh, hygienic, and presentation-ready—crafted to elevate <span class="text-amber-800 font-semibold">corporate meetings, celebrations, and heartfelt gifting</span> across Jakarta.',
        about_eyebrow: "ABOUT US",
        about_headline: 'Homemade flavors &amp; <span class="italic font-semibold text-maroon-700">thoughtful gifting.</span>',
        about_lead: "Karanba brings together authentic homemade recipes, fresh ingredients, and refined packaging for every occasion. To us, every box is a way to share warmth and build lasting partnerships.",
        about_pillar_title: "core offerings",
        about_pillar_sub: "Snack box, lunch box, hampers",
        about_col1_heading: "CRAFT &amp; PRESENTATION",
        about_col1_i1: "Fresh &amp; hygienic ingredients",
        about_col1_i2: "Balanced homemade taste",
        about_col1_i3: "Neat, event-ready packaging",
        about_col2_heading: "EVENTS &amp; GIFTING",
        about_col2_i1: "Meetings &amp; office seminars",
        about_col2_i2: "Milestones &amp; family gatherings",
        about_col2_i3: "Holiday hampers &amp; keepsakes",
        about_stat1_title: "institutional &amp; corporate clients",
        about_stat1_sub: "Agencies, campuses, enterprises",
        about_stat2_title: "Serving since",
        about_stat2_sub: "Based in Ciracas, East Jakarta",
        menu_badge: "Signature Offerings",
        menu_title: "Karanba Event & Gifting Catalog",
        menu_desc: "Freshly prepared, crowd-pleasing menus thoughtfully packaged so you can host effortlessly.",
        filter_all: "All Offerings",
        card1_tag: "Effortless & Hygienic",
        card1_title: "Premium Snack Box",
        card1_desc: "A balanced pairing of sweet and savory homemade treats, neatly packed with bottled water—ideal for conferences, team meetings, and family gatherings.",
        card1_b1: "Chicken Lemper / Mayo Risoles",
        card1_b2: "Steamed Sponge Cake / Fresh Fruit Tartlet",
        card1_b3: "2-Piece, 3-Piece, or Custom Assortment",
        card1_note: "Tailored to your budget",
        card2_tag: "Event Favorite",
        card2_title: "Premium Lunch Box",
        card2_desc: "A hearty, well-balanced meal box featuring fragrant rice, spiced grilled or fried chicken, savory sides, fresh greens, and Karanba’s signature sambal.",
        card2_b1: "Honey Grilled Chicken / Galangal Chicken",
        card2_b2: "Sweet Soy Tempeh & Crispy Tofu",
        card2_b3: "Signature Sambal & Crisp Crackers",
        card2_note: "Customizable main & sides",
        card3_tag: "Exclusive & Refined",
        card3_title: "Occasion Hampers",
        card3_desc: "Thoughtfully presented gift hampers filled with artisanal sponge cakes, homemade cookies, or celebratory rice sets—finished with ribbons and custom notes.",
        card3_b1: "Cheese Sponge / Soft Swiss Roll",
        card3_b2: "Gift Box + Personalized Greeting Card",
        card3_b3: "Ideal for Holidays & Milestone Gifting",
        card3_note: "Gift-Ready Packaging",
        custom_banner_title: "Working with a Specific Event Budget?",
        custom_banner_desc: 'Let us tailor the right <span class="text-maroon-800 font-semibold">Snack Box, Lunch Box, or Hamper</span> lineup to fit your headcount and budget seamlessly.',
        reviews_badge: "Verified Google Maps Reviews",
        reviews_title: "Trusted by Happy Hosts & Teams",
        rating_label: "Customer Rating",
        reviews_all_link: "Read All Reviews on Google Maps",
        rev1_quote: '"Ordered three snack varieties from Karanba for an office event—every bite was delicious, reasonably priced for Jakarta, and delivered right on time. Thank you and wishing you continued success!"',
        rev1_meta: "Order: Snack Box for Office Meeting",
        rev2_quote: '"The marble cake and cookie hampers from Karanba looked so aesthetic. Everyone loved how soft the cake was with a rich natural butter aroma and just the right sweetness."',
        rev2_meta: "Order: Snack Box & Gifting",
        rev3_quote: '"Great taste, fast-response admin, and punctual delivery every time."',
        rev3_meta: "Order: Wedding Akad Snack Box",
        rev4_quote: '"The cakes are delicious and varied, including traditional market snacks, at affordable prices. They also offer Eid hamper packages—I’ve ordered the brownie hamper, fruit pie, and steamed brownie sponge. The Eid hampers have beautiful decoration and packaging, and the cakes are soft too. Alhamdulillah, thank you Karanba 😍🙏🏻"',
        rev4_meta: "Order: Eid Hampers",
        rev5_quote: '"The snack box is worth it—IDR 15k gets you 3 items, and every one of them is delicious. The admin is friendly and communicative too. Recommended if you’re looking for snack boxes in East Jakarta."',
        rev5_meta: "Order: Corporate Meeting Snack Box",
        rev6_quote: '"We are very satisfied with KARANBA Catering’s service and quality. The food is delicious, the presentation elegant, and it suits both formal events and iftar gatherings. Professional and punctual service. Highly recommended!"',
        rev6_meta: "Order: Snack Box & Lunch Box for Meeting",
        bottom_cta_title: 'Ready to Serve <span class="italic text-amber-300">Memorable Homemade Flavors</span> at Your Next Event?',
        bottom_cta_desc: 'Connect with the Karanba team today to reserve your <span class="text-amber-200 font-semibold">Snack Boxes, Lunch Boxes, or Hampers</span>.',
        faq_title: "Frequently Asked Questions",
        faq_desc: "Still have questions? Chat directly with our team on WhatsApp for quick assistance.",
        faq1_q: "How do I place an order with Karanba?",
        faq1_a: 'Tap "Chat With Us" or "Order via WhatsApp" on this page, then share your preferred menu, portion count, event date, and delivery address. Our team will gladly guide you through your order.',
        faq2_q: "What can I order from Karanba?",
        faq2_a: "We craft Snack Boxes, Lunch Boxes, and Hampers suited for office meetings, seminars, social gatherings, family milestones, and festive holidays.",
        faq3_q: "Can menus be customized to match our budget?",
        faq3_a: "Yes. We can curate Snack Box, Lunch Box, and Hamper selections around your target budget and event needs—just let our team know what you have in mind.",
        faq4_q: "Do you accept last-minute or same-day orders?",
        faq4_a: "We do not keep ready stock as everything is made fresh to order. We recommend booking at least H-1 (18 hours in advance), or earlier for larger quantities so we can plan ahead with you.",
        faq5_q: "What is the minimum order and ideal lead time?",
        faq5_a: "The minimum order is 15 pax for Snack Boxes and Lunch Boxes, while hampers and whole cakes can be ordered individually. Booking by H-1 is best—message our admin with your event date for availability.",
        faq6_q: "Do you deliver to event venues and how is shipping calculated?",
        faq6_a: "Delivery is available and calculated based on destination. Share your venue address with our admin to check rates—shipping discounts also apply for orders of 100+ pax or invoices starting from IDR 1,000,000.",
        faq7_q: "What are your customer service hours?",
        faq7_a: "Our team is available daily from 07:00 AM to 09:00 PM WIB.",
        faq8_q: "Which items are most popular among customers?",
        faq8_a: "Ask our admin for the current customer favorites—we’ll gladly recommend top picks based on your event style.",
        clients_desc: 'Our journey has grown alongside government agencies, universities, and leading companies that trust <strong class="text-maroon-800 font-bold">Karanba</strong> to cater their gatherings.',
        clients_stat: "Institutional &amp;<br>corporate clients",
        ig_follow_label: "Follow us!",
        ig_subtitle: 'Peek at recent orders, <span class="text-maroon-800 font-semibold">snack boxes, lunch boxes, &amp; hampers</span> before you book.',
        ig_follow_btn: "Follow",
        footer_desc: "Crafting fresh, 100% halal, and hygienic homemade Snack Boxes, Lunch Boxes, and Hampers. Spread love through taste.",
        footer_cc_title: "Customer Center",
        footer_wa_text: "0896-1304-2484 (Chat With Us)",
        footer_hours: "Open Daily: 07:00 - 21:00 WIB",
        footer_follow: "Connect With Us",
        footer_rights: "All rights reserved."
    }
};

function applyLanguage(lang) {
    const dict = translations[lang] || translations.id;
    document.documentElement.lang = lang;

    const titleEl = document.getElementById('page-title');
    if (titleEl && dict.page_title) {
        titleEl.textContent = dict.page_title;
    }

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (Object.prototype.hasOwnProperty.call(dict, key)) {
            el.innerHTML = dict[key];
        }
    });

    document.querySelectorAll('[data-lang-btn]').forEach(btn => {
        const isActive = btn.getAttribute('data-lang-btn') === lang;
        btn.setAttribute('aria-pressed', String(isActive));
        if (isActive) {
            btn.classList.remove('text-gray-700', 'hover:text-maroon-900');
            btn.classList.add('bg-white', 'text-maroon-900', 'shadow-sm');
        } else {
            btn.classList.remove('bg-white', 'text-maroon-900', 'shadow-sm');
            btn.classList.add('text-gray-700', 'hover:text-maroon-900');
        }
    });

    if (typeof window.syncHeroSlideLang === 'function') {
        window.syncHeroSlideLang();
    }
}

function setLanguage(lang) {
    applyLanguage(lang);
    try {
        localStorage.setItem('karanba_lang', lang);
    } catch (e) {}
}

(function initLanguage() {
    let savedLang = 'id';
    try {
        const stored = localStorage.getItem('karanba_lang');
        if (stored && translations[stored]) {
            savedLang = stored;
        }
    } catch (e) {}
    applyLanguage(savedLang);
})();

// Mobile Menu Toggle
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
const menuIconOpen = document.getElementById('menu-icon-open');
const menuIconClose = document.getElementById('menu-icon-close');

function setMobileMenu(open) {
    mobileMenu.classList.toggle('hidden', !open);
    menuIconOpen.classList.toggle('hidden', open);
    menuIconClose.classList.toggle('hidden', !open);
    mobileMenuBtn.setAttribute('aria-expanded', String(open));
}
mobileMenuBtn.addEventListener('click', () => {
    setMobileMenu(mobileMenu.classList.contains('hidden'));
});
mobileMenu.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', () => setMobileMenu(false));
});

// Menu Filter
function filterMenu(category, clickedBtn) {
    const cards = document.querySelectorAll('.menu-card');
    const tabs = document.querySelectorAll('.menu-tab');

    tabs.forEach(tab => {
        tab.classList.remove('bg-maroon-700', 'text-white');
        tab.classList.add('bg-white', 'text-gray-800');
    });

    const activeBtn = clickedBtn || (typeof event !== 'undefined' && event.currentTarget);
    if (activeBtn) {
        activeBtn.classList.remove('bg-white', 'text-gray-800');
        activeBtn.classList.add('bg-maroon-700', 'text-white');
    }

    cards.forEach(card => {
        if (category === 'all') {
            card.style.display = 'flex';
        } else {
            if (card.classList.contains('category-' + category)) {
                card.style.display = 'flex';
            } else {
                card.style.display = 'none';
            }
        }
    });
}

// Testimonial Slider Scroll
function scrollTestimonial(direction) {
    const slider = document.getElementById('testimonial-slider');
    const scrollAmount = slider.clientWidth * 0.8;
    if (direction === 'next') {
        slider.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    } else {
        slider.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    }
}

// FAQ Toggle
function toggleFaq(button) {
    const answer = button.nextElementSibling;
    const isOpen = !answer.classList.contains('hidden');

    document.querySelectorAll('#faq .faq-answer').forEach(item => {
        item.classList.add('hidden');
    });

    document.querySelectorAll('#faq button').forEach(item => {
        item.setAttribute('aria-expanded', 'false');
        const icon = item.querySelector('svg');
        if (icon) {
            icon.classList.remove('rotate-180');
        }
    });

    if (!isOpen) {
        answer.classList.remove('hidden');
        button.setAttribute('aria-expanded', 'true');
        const icon = button.querySelector('svg');
        if (icon) {
            icon.classList.add('rotate-180');
        }
    }
}

// Marquee: duplicate each logo row for a seamless loop (skipped when the user prefers reduced motion)
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.animate-marquee-left, .animate-marquee-right').forEach(track => {
        const clone = track.firstElementChild.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.querySelectorAll('img').forEach(img => { img.alt = ''; });
        track.appendChild(clone);
    });
}

// Event bindings (no inline onclick, so the site works with a strict Content-Security-Policy)
document.querySelectorAll('[data-lang-btn]').forEach(btn => btn.addEventListener('click', () => setLanguage(btn.dataset.langBtn)));
document.querySelectorAll('[data-slide]').forEach(btn => btn.addEventListener('click', () => goToHeroSlide(Number(btn.dataset.slide))));
document.getElementById('hero-toggle-btn').addEventListener('click', () => toggleHeroSlideshow());
document.querySelectorAll('[data-filter]').forEach(btn => btn.addEventListener('click', () => filterMenu(btn.dataset.filter, btn)));
document.querySelectorAll('[data-scroll]').forEach(btn => btn.addEventListener('click', () => scrollTestimonial(btn.dataset.scroll)));
document.querySelectorAll('[data-faq]').forEach(btn => btn.addEventListener('click', () => toggleFaq(btn)));
