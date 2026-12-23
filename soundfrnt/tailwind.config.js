/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F3F5F1',
        surface: { 1: '#FFFFFF', 2: '#E9EDE7', 3: '#DDE4DC' },
        primary: { 50: '#E8F1EC', 100: '#D2E4DB', 300: '#7FB3A6', DEFAULT: '#23635C', 600: '#1B504A', 700: '#143F3A' },
        text: { 1: '#172C2B', 2: '#3A5250', 3: '#526663', 'on-primary': '#FFFFFF' },
        line: { DEFAULT: 'rgba(23,44,43,0.12)', strong: '#7C8D88' },
        success: { DEFAULT: '#23635C', bg: '#E1EEE7' },
        warn: { DEFAULT: '#815300', bg: '#F8EFD8' },
        danger: { DEFAULT: '#A3352A', bg: '#F8E6E1' },
        info: { DEFAULT: '#2A5D7C', bg: '#E1ECF1' },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        display: ['clamp(2.625rem, 6.6vw, 5.25rem)', { lineHeight: '1.03', fontWeight: '600', letterSpacing: '-0.025em' }],
        h1: ['clamp(2rem, 4.6vw, 3.25rem)', { lineHeight: '1.08', fontWeight: '600', letterSpacing: '-0.018em' }],
        h2: ['clamp(1.625rem, 2.8vw, 2.125rem)', { lineHeight: '1.14', fontWeight: '600', letterSpacing: '-0.012em' }],
        h3: ['1.3125rem', { lineHeight: '1.25', fontWeight: '600', letterSpacing: '-0.006em' }],
        'body-lg': ['clamp(1.125rem, 1.7vw, 1.3125rem)', { lineHeight: '1.45' }],
        body: ['1.0625rem', { lineHeight: '1.5', letterSpacing: '-0.008em' }],
        'body-sm': ['0.9375rem', { lineHeight: '1.47' }],
        caption: ['0.8125rem', { lineHeight: '1.45' }],
        overline: ['0.8125rem', { lineHeight: '1.3', fontWeight: '600' }],
      },
      borderRadius: { xs: '6px', sm: '10px', md: '14px', lg: '20px', xl: '28px', pill: '999px' },
      boxShadow: {
        e1: '0 1px 2px rgba(23,44,43,0.06)',
        e2: '0 1px 2px rgba(23,44,43,0.05), 0 8px 24px rgba(23,44,43,0.06)',
        e3: '0 2px 6px rgba(23,44,43,0.06), 0 24px 60px rgba(23,44,43,0.16)',
      },
      maxWidth: { content: '1120px', measure: '40rem' },
      spacing: { header: '56px' },
      transitionTimingFunction: { 'out-soft': 'cubic-bezier(0.2,0.7,0.2,1)' },
      transitionDuration: { 120: '120ms', 200: '200ms', 420: '420ms' },
      keyframes: { breathe: { '0%,100%': { opacity: '0.45' }, '50%': { opacity: '1' } } },
      animation: { breathe: 'breathe 2.4s ease-in-out infinite' },
    },
  },
  plugins: [],
}
