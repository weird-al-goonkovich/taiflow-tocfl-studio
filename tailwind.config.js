/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F3F4F8',
        obsidian: '#171821',
        brand: {
          DEFAULT: '#6C5CE7',
          violet: '#7C3AED',
          soft: '#F3F0FF',
        },
        mint: {
          DEFAULT: '#10B981',
          soft: '#ECFDF5',
        },
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans TC"', '"PingFang TC"', '"Microsoft JhengHei"', 'sans-serif'],
        serif: ['"BiauKai"', '"Kaiti TC"', '"DFKai-SB"', '"Noto Serif TC"', 'serif'],
        hanzi: ['"BiauKai"', '"Kaiti TC"', '"DFKai-SB"', '"Noto Serif TC"', '"Noto Sans TC"', 'serif'],
      },
      boxShadow: {
        card: '0 2px 10px rgba(17, 24, 39, 0.03), 0 1px 2px rgba(17, 24, 39, 0.02)',
        float: '0 12px 32px rgba(23, 24, 33, 0.14)',
      },
    },
  },
  plugins: [],
};
