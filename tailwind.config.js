/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/renderer/src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        archivo: ['"Archivo"', 'sans-serif']
      },
      colors: {
        surface: '#0e0e10',
        accent: '#6366f1'
      }
    }
  },
  plugins: []
}
