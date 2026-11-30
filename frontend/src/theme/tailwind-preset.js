// CreditBridge Tailwind preset, adapted from the Buzzer Beater theme (Isaiah's CS 639 P2 project).
//
// It REPLACES Tailwind's default colour palette (theme.colors, not theme.extend.colors), so
// raw palette utilities such as `bg-slate-800` or `text-red-400` don't exist: the only
// colours a component can name are the semantic tokens from tokens.css.

/** `rgb(var(--name) / <alpha-value>)`, so opacity modifiers like `bg-accent/20` work. */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

const tone = (name) => ({
  DEFAULT: token(name),
  fg: token(`${name}-fg`),
  soft: token(`${name}-soft`),
  text: token(`${name}-text`),
});

/** @type {import('tailwindcss').Config} */
export default {
  content: [],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',

      canvas: token('canvas'),
      surface: {
        DEFAULT: token('surface'),
        2: token('surface-2'),
        3: token('surface-3'),
      },
      line: {
        DEFAULT: token('line'),
        strong: token('line-strong'),
      },
      fg: {
        DEFAULT: token('fg'),
        muted: token('fg-muted'),
        subtle: token('fg-subtle'),
      },
      accent: { ...tone('accent'), hover: token('accent-hover') },
      success: tone('success'),
      warning: tone('warning'),
      danger: tone('danger'),
      info: tone('info'),
      focus: token('focus'),
      scrim: token('scrim'),
    },
    extend: {
      fontFamily: {
        sans: ['"Red Hat Text Variable"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
        display: ['"Red Hat Display Variable"', '"Red Hat Text Variable"', 'system-ui', 'sans-serif'],
        mono: ['"Red Hat Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgb(var(--shadow) / 0.06), 0 1px 3px rgb(var(--shadow) / 0.08)',
        raised: '0 4px 12px -2px rgb(var(--shadow) / 0.12), 0 2px 4px -2px rgb(var(--shadow) / 0.08)',
        overlay: '0 16px 40px -8px rgb(var(--shadow) / 0.28), 0 4px 12px -4px rgb(var(--shadow) / 0.16)',
      },
      // Plain `border` / `divide` get the divider token instead of Preflight's currentColor.
      borderColor: {
        DEFAULT: token('line'),
      },
      ringColor: {
        DEFAULT: token('focus'),
      },
      ringOffsetColor: {
        DEFAULT: token('canvas'),
      },
      keyframes: {
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.96) translateY(4px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
      },
      animation: {
        'pop-in': 'pop-in 220ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both',
      },
    },
  },
};
