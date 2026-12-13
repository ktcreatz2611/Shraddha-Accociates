import type { Config } from 'tailwindcss'

// Design tokens — full palette lands in Step 2.
// Defined here so tsconfig.node.json includes this file.
const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Brand palette (Step 2 expands these into CSS vars)
        navy: {
          DEFAULT: '#0F1E36',
          50: '#E8ECF2',
          900: '#0A1628',
        },
        alabaster: '#F8F7F4',
        slate: {
          brand: '#1E293B',
        },
        copper: '#D96B27',
        gold: '#C6A15B',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
}

export default config
