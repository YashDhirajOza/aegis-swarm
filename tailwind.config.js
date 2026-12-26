/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        radar: {
          green: '#00ff66',
          darkgreen: '#003311',
          cyan: '#00e5ff',
          red: '#ff3344',
          amber: '#ffaa00',
          dark: '#050a0e',
          panel: 'rgba(5, 15, 25, 0.82)',
          border: 'rgba(0, 229, 255, 0.35)',
        }
      },
      fontFamily: {
        mono: ['"Share Tech Mono"', 'Consolas', 'monospace'],
        orbitron: ['Orbitron', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 15px rgba(0, 229, 255, 0.4)',
        'glow-green': '0 0 15px rgba(0, 255, 102, 0.4)',
        'glow-red': '0 0 15px rgba(255, 51, 68, 0.4)',
      },
      animation: {
        'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'radar-sweep': 'sweep 4s linear infinite',
      },
      keyframes: {
        sweep: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        }
      }
    },
  },
  plugins: [],
}
