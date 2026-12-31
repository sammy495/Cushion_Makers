/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 900: '#070b16', 800: '#0a1020', 700: '#121a31', 600: '#1b2544' },
        gold: { 400: '#e9c46a', 500: '#e0b24a', 600: '#c99a2e' },
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', '"Segoe UI"', '"Noto Sans Devanagari"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
