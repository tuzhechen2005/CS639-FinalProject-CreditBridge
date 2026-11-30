import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Teach tailwind-merge the preset's custom shadows, so `shadow-card` and `shadow-raised`
// override each other instead of being mistaken for shadow colours.
const twMerge = extendTailwindMerge({
  extend: { classGroups: { shadow: [{ shadow: ['card', 'raised', 'overlay'] }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
