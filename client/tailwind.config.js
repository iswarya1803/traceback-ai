/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#060B18',
          900: '#0B1426',
          800: '#111E38',
          700: '#1A2B4C'
        },
        cyan: {
          electric: '#00D9FF'
        },
        purple: {
          neon: '#8B5CF6'
        },
        emerald: {
          detective: '#10B981'
        },
        softwhite: '#F8FAFC'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace']
      },
      boxShadow: {
        glow: '0 0 24px rgba(0, 217, 255, 0.18)',
        'glow-purple': '0 0 24px rgba(139, 92, 246, 0.22)'
      }
    }
  },
  plugins: []
};
