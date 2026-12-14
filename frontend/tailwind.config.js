/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
        },
        dark: {
          50: '#f4f4f6',
          100: '#e4e5e9',
          200: '#c8cbd2',
          300: '#a3a7b3',
          400: '#7b808e',
          500: '#5c606d',
          600: '#353842',
          700: '#23252c',
          800: '#131418',
          900: '#0b0c0f',
          950: '#060607',
        }
      },
      fontFamily: {
        display: ['Chakra Petch', 'Space Grotesk', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
