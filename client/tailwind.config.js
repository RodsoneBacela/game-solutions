/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Rajdhani', 'sans-serif'],
        sans:    ['Inter', 'sans-serif'],
        mono:    ['JetBrains Mono', 'monospace'],
      },
      colors: {
        // Using rgb channel format: "R G B" (no commas) enables bg-brand/10 etc.
        brand: {
          DEFAULT: 'rgb(245 166 35)',
          dark:    'rgb(184 122 26)',
          light:   'rgb(255 194 77)',
        },
        surface: {
          DEFAULT: 'rgb(8 12 16)',
          card:    'rgb(17 24 32)',
          panel:   'rgb(13 18 25)',
          hover:   'rgb(22 30 40)',
          input:   'rgb(10 16 24)',
        },
        accent: {
          teal:   'rgb(0 212 255)',
          green:  'rgb(0 230 118)',
          red:    'rgb(255 61 90)',
          purple: 'rgb(168 85 247)',
          orange: 'rgb(255 140 0)',
        },
        border: {
          DEFAULT: 'rgb(30 45 61)',
          glow:    'rgb(42 64 96)',
        },
      },
      // Extend the opacity scale to include non-standard values used in the codebase
      opacity: {
        8: '0.08',
      },
      borderOpacity:     { 8: '0.08' },
      backgroundOpacity: { 8: '0.08' },
      textOpacity:       { 8: '0.08' },
      keyframes: {
        slideUp: { from: { transform: 'translateY(10px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        fadeIn:  { from: { opacity: '0' },                                to: { opacity: '1' } },
        scan:    { from: { top: '0' },                                    to: { top: '100%' } },
      },
      animation: {
        'slide-up': 'slideUp 0.2s ease-out',
        'fade-in':  'fadeIn 0.15s ease-out',
        'scan':     'scan 2.5s linear infinite',
      },
    },
  },
  plugins: [],
};
