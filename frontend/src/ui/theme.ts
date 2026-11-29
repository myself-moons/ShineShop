/**
 * Theme Manager for ShineShop
 * Provides accessible Light/Dark mode toggling with:
 * - System preference detection (prefers-color-scheme)
 * - Persistent choice in localStorage
 * - WCAG 2.1 AA high contrast tokens
 * - Screen-reader announcements and ARIA attributes
 */

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'shineshop_theme';

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolves current theme based on localStorage or OS media query.
 */
export function getInitialTheme(): Theme {
  const storage = getStorage();
  if (storage) {
    try {
      const saved = storage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch {
      // Storage access blocked or restricted
    }
  }

  if (typeof window !== 'undefined' && window.matchMedia) {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }

  return 'light';
}

/**
 * Applies theme to DOM root and updates the toggle button accessibility state.
 */
export function applyTheme(
  theme: Theme,
  toggleBtn?: HTMLButtonElement | null,
  announceFn?: (msg: string) => void,
  shouldAnnounce = false
): void {
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }

  if (toggleBtn) {
    const isDark = theme === 'dark';
    toggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    toggleBtn.setAttribute(
      'aria-label',
      isDark ? 'Switch to light theme' : 'Switch to dark theme'
    );
    toggleBtn.title = isDark ? 'Switch to light theme' : 'Switch to dark theme';

    const iconEl = toggleBtn.querySelector('.theme-icon');
    const textEl = toggleBtn.querySelector('.theme-text');
    if (iconEl) {
      iconEl.textContent = isDark ? '☀️' : '🌙';
    }
    if (textEl) {
      textEl.textContent = isDark ? 'Light Mode' : 'Dark Mode';
    }
  }

  if (shouldAnnounce && announceFn) {
    announceFn(theme === 'dark' ? 'Theme changed to dark mode.' : 'Theme changed to light mode.');
  }
}

/**
 * Initializes theme controller and binds event listeners.
 */
export function setupTheme(
  toggleBtn: HTMLButtonElement,
  announceFn?: (msg: string) => void
): {
  getTheme: () => Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
} {
  let currentTheme = getInitialTheme();
  applyTheme(currentTheme, toggleBtn, announceFn, false);

  const toggle = () => {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(currentTheme, toggleBtn, announceFn, true);
  };

  toggleBtn.addEventListener('click', toggle);

  // Listen for OS system theme changes if user hasn't set an explicit preference
  if (typeof window !== 'undefined' && window.matchMedia) {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (e: MediaQueryListEvent) => {
      let hasManualPref = false;
      const storage = getStorage();
      if (storage) {
        try {
          hasManualPref = storage.getItem(STORAGE_KEY) !== null;
        } catch {
          hasManualPref = false;
        }
      }

      if (!hasManualPref) {
        currentTheme = e.matches ? 'dark' : 'light';
        applyTheme(currentTheme, toggleBtn, announceFn, false);
      }
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleSystemChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      // Fallback for older browsers
      mediaQuery.addListener(handleSystemChange);
    }
  }

  return {
    getTheme: () => currentTheme,
    setTheme: (t: Theme) => {
      currentTheme = t;
      applyTheme(t, toggleBtn, announceFn, true);
    },
    toggleTheme: toggle,
  };
}
