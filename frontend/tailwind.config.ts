import type { Config } from 'tailwindcss';
import preset from './src/theme/tailwind-preset.js';

// Colours, fonts and shadows come from the preset, which replaces Tailwind's default palette
// with the semantic design tokens (docs/style-guide.md).
export default {
  presets: [preset],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
} satisfies Config;
