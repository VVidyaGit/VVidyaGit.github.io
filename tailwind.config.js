/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  corePlugins: { backdropFilter: false, backdropBlur: false },
  theme: {
    extend: {
      fontFamily: {
        round: [
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          '"Heiti SC"',
          'sans-serif',
        ],
      },
      colors: {
        cream: '#FFFDF7',
        warm: {
          50: '#FFF9EC',
          100: '#FFF1D6',
          200: '#FFE2AC',
          300: '#FFD07F',
          400: '#F8B65A',
          500: '#EE9A3A',
        },
        berry: '#F27E93',
      },
      boxShadow: {
        'soft-btn': '0 6px 0 0 #EBC98F',
      },
    },
  },
  plugins: [],
};

