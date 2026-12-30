/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#4d362c',
        'ink-soft': '#76584a',
        cream: '#fff9ed',
        'cream-deep': '#f6ead4',
        butter: '#f8d778',
        phoebe: '#6e9be8',
        'phoebe-gold': '#f5b942',
        phrolova: '#c94356',
        'phrolova-sage': '#8db3a8',
        meadow: '#96c974',
        'meadow-deep': '#6da353',
      },
      fontFamily: {
        storybook: [
          '"PingFang SC"',
          '"Hiragino Maru Gothic ProN"',
          '"Microsoft YaHei UI"',
          '"Yuanti SC"',
          '"YouYuan"',
          '"Noto Sans SC"',
          'system-ui',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 6px 0 #4d362c, 0 12px 24px rgba(77, 54, 44, 0.18)',
        'card-sm': '0 4px 0 #4d362c, 0 6px 14px rgba(77, 54, 44, 0.15)',
        btn: '0 4px 0 #4d362c',
        'btn-pressed': '0 1px 0 #4d362c',
      },
      keyframes: {
        popIn: {
          '0%': { transform: 'scale(0.82) translateY(10px)', opacity: '0' },
          '70%': { transform: 'scale(1.04) translateY(-2px)', opacity: '1' },
          '100%': { transform: 'scale(1) translateY(0)', opacity: '1' },
        },
        emoteBounce: {
          '0%': { transform: 'scale(1)' },
          '25%': { transform: 'scale(1.18, 0.86)' },
          '55%': { transform: 'scale(0.94, 1.08)' },
          '80%': { transform: 'scale(1.04, 0.97)' },
          '100%': { transform: 'scale(1)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px) rotate(-1deg)' },
          '50%': { transform: 'translateY(-7px) rotate(1deg)' },
        },
        pulseRing: {
          '0%': { transform: 'scale(0.94)', opacity: '0.8' },
          '50%': { transform: 'scale(1.05)', opacity: '1' },
          '100%': { transform: 'scale(0.94)', opacity: '0.8' },
        },
      },
      animation: {
        'pop-in': 'popIn 0.28s cubic-bezier(0.22, 1.3, 0.36, 1) forwards',
        'emote-bounce': 'emoteBounce 0.42s cubic-bezier(0.22, 1.3, 0.36, 1)',
        'float-slow': 'floatSlow 4.2s ease-in-out infinite',
        'pulse-ring': 'pulseRing 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
