/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: '#0B0F17',
        surface: '#0F172A',
        elevated: '#131C2E',
        borderSubtle: '#1E293B',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(99, 102, 241, 0.25), 0 8px 32px -12px rgba(99, 102, 241, 0.25)',
        emeraldGlow: '0 0 0 1px rgba(16, 185, 129, 0.3), 0 8px 32px -12px rgba(16, 185, 129, 0.2)',
      },
    },
  },
  plugins: [],
};
