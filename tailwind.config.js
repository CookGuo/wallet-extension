/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/popup/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#6366f1',
        'primary-dark': '#4f46e5',
      },
    },
  },
  plugins: [],
};
