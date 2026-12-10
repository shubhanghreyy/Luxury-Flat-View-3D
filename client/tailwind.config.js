/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 950: '#07101c', 900: '#0b1626', 800: '#12223a', 700: '#1e3048', 600: '#2a4262' },
        line: '#5b8cc4',
        gold: { DEFAULT: '#d9a441', light: '#e8c27a' },
        status: { available: '#7fc8a0', booked: '#f0bd4f', sold: '#b8bec8' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
