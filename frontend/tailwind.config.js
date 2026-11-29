/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        bg: {
          canvas: 'var(--sg-bg-canvas)',
          surface: 'var(--sg-bg-surface)',
          subtle: 'var(--sg-bg-subtle)',
          muted: 'var(--sg-bg-muted)',
        },
        ink: {
          primary: 'var(--sg-text-primary)',
          secondary: 'var(--sg-text-secondary)',
          muted: 'var(--sg-text-muted)',
        },
        border: {
          subtle: 'var(--sg-border-subtle)',
          strong: 'var(--sg-border-strong)',
        },
        accent: {
          primary: 'var(--sg-accent-primary)',
          hover: 'var(--sg-accent-primary-hover)',
          soft: 'var(--sg-accent-soft)',
          pink: 'var(--sg-accent-pink)',
          pinkSoft: 'var(--sg-accent-pink-soft)',
          blue: 'var(--sg-accent-blue)',
          blueSoft: 'var(--sg-accent-blue-soft)',
        },
        status: {
          eligible: 'var(--sg-status-eligible)',
          eligibleBg: 'var(--sg-status-eligible-bg)',
          eligibleBorder: 'var(--sg-status-eligible-border)',
          ineligible: 'var(--sg-status-ineligible)',
          ineligibleBg: 'var(--sg-status-ineligible-bg)',
          ineligibleBorder: 'var(--sg-status-ineligible-border)',
          needsInfo: 'var(--sg-status-needs-info)',
          needsInfoBg: 'var(--sg-status-needs-info-bg)',
          needsInfoBorder: 'var(--sg-status-needs-info-border)',
          uncertain: 'var(--sg-status-uncertain)',
          uncertainBg: 'var(--sg-status-uncertain-bg)',
          uncertainBorder: 'var(--sg-status-uncertain-border)',
        },
      },
      boxShadow: {
        xs: 'var(--sg-shadow-xs)',
        sm: 'var(--sg-shadow-sm)',
        md: 'var(--sg-shadow-md)',
        lg: 'var(--sg-shadow-lg)',
        glow: 'var(--sg-shadow-glow)',
      },
      borderRadius: {
        sm: 'var(--sg-radius-sm)',
        md: 'var(--sg-radius-md)',
        lg: 'var(--sg-radius-lg)',
        xl: 'var(--sg-radius-xl)',
      },
    },
  },
  plugins: [],
}
