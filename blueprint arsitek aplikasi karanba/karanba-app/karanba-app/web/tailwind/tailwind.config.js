/** Konfigurasi Tailwind v3. Build: npm run build (atau `make css` dari root proyek). */
module.exports = {
  // Semua class Tailwind harus tertulis utuh di berkas-berkas ini (jangan disusun dinamis).
  content: ['../*.html', '../static/app.js', '../static/admin.js', '../static/order.js', '../static/login.js'],
  theme: {
    extend: {
      colors: {
        karanba: { wine: '#7B2438', wineDark: '#641B2D', cream: '#F4EBDD', sand: '#E7D8BC', taupe: '#B9A783', ink: '#282323' }
      },
      fontFamily: { sans: ['"DM Sans"', 'Arial', 'sans-serif'], display: ['"Playfair Display"', 'Georgia', 'serif'] },
      boxShadow: { soft: '0 18px 50px rgba(74, 48, 35, .10)' },
      keyframes: { marquee: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } } },
      animation: { marquee: 'marquee 45s linear infinite' }
    }
  },
  plugins: []
};
