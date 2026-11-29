import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

// Light/dark state, adapted from the Buzzer Beater theme (Isaiah's CS 639 P2 project).

/** The inline script in index.html reads the same key to set the theme before first paint —
 * keep them in sync. */
export const THEME_STORAGE_KEY = 'creditbridge-theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null; // storage disabled (private mode): fall back to the OS preference
  }
}

function systemTheme(): Theme {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

function currentTheme(): Theme {
  const attr = document.documentElement.dataset.theme;
  return attr === 'light' || attr === 'dark' ? attr : storedTheme() ?? systemTheme();
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  listeners.forEach((notify) => notify());
}

// Until the user picks a theme, follow the OS live (e.g. a laptop switching at sunset).
window.matchMedia(DARK_QUERY).addEventListener('change', () => {
  if (!storedTheme()) apply(systemTheme());
});
// Another tab of this app changed the theme.
window.addEventListener('storage', (e) => {
  if (e.key === THEME_STORAGE_KEY) apply(storedTheme() ?? systemTheme());
});

export function setTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.add('theme-transition');
  window.setTimeout(() => root.classList.remove('theme-transition'), 300);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Not persisted, but still applied for this page view.
  }
  apply(theme);
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, currentTheme);
  const toggle = useCallback(() => setTheme(currentTheme() === 'dark' ? 'light' : 'dark'), []);
  return { theme, setTheme, toggle };
}
