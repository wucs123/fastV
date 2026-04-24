/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        dark: {
          50: '#e8e8ee',
          100: '#c5c5d2',
          200: '#9f9fb5',
          300: '#797998',
          400: '#5c5c82',
          500: '#3f3f6d',
          600: '#393965',
          700: '#31315a',
          800: '#292950',
          900: '#1b1b3e',
          950: '#0f0f1a'
        },
        accent: {
          DEFAULT: '#6366f1',
          light: '#818cf8',
          dark: '#4f46e5'
        }
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'spin-slow': 'spin 8s linear infinite'
      }
    }
  },
  plugins: []
}
