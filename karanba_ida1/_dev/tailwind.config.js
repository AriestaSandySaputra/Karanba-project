module.exports = {
  content: ['./index.html', './assets/app.js'],
  theme: {
    extend: {
      colors: {
        maroon: { 50: '#FDF2F4', 100: '#FBE5E9', 200: '#F7C6CC', 300: '#EE96A3', 400: '#E15F74', 500: '#C23249', 600: '#9E2034', 700: '#7A1C1C', 800: '#5C1215', 900: '#430B0D', 950: '#2A0507' },
        ivory: { 50: '#FFFEFB', 100: '#FDFBF7', 200: '#F9F4E8', 300: '#F0E6D2', 400: '#E3D3B5', 500: '#CBBA96', 900: '#2A261F' },
        leafGreen: { 500: '#4A7C38', 600: '#3D682E' }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'sans-serif'],
        serif: ['Playfair Display', 'serif']
      },
      boxShadow: {
        soft: '0 12px 32px -6px rgba(122, 28, 28, 0.12)',
        card: '0 6px 24px rgba(122, 28, 28, 0.05)',
        floating: '0 22px 44px rgba(122, 28, 28, 0.18)',
        // used in the markup but missing from Tailwind v3 (they were silently ignored before)
        xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        '2xs': '0 1px rgba(0, 0, 0, 0.05)'
      },
      borderRadius: { xs: '0.125rem' },
      backdropBlur: { xs: '4px' }
    }
  }
};
