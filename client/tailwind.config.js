/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#006680',
        'primary-dark': '#004D60',
        secondary: '#6B778C',
        accent: '#00B8D9',
        background: '#F5F7FA',
        surface: '#FFFFFF',
        'text-primary': '#28334A',
        'text-secondary': '#6B778C',
        border: '#E4E9EF',
        success: '#36B37E',
        warning: '#FFAB00',
        error: '#DE350B',
      },
      fontFamily: {
        sans: ['Poppins', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Bitter', 'Georgia', 'serif'],
      },
      boxShadow: {
        'card': '0 2px 12px rgba(40, 51, 74, 0.08)',
        'card-hover': '0 8px 24px rgba(40, 51, 74, 0.12)',
        'navbar': '0 2px 8px rgba(40, 51, 74, 0.06)',
      },
      borderRadius: {
        'xl': '12px',
        '2xl': '16px',
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
}
