/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Color de marca ModasLa34 (cámbialo aquí si quieres otro)
        brand: {
          50: '#fdf2f8',
          100: '#fce7f3',
          500: '#db2777',
          600: '#be185d',
          700: '#9d174d',
        },
      },
    },
  },
  plugins: [],
};
