// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getInitialTheme, applyTheme, setupTheme } from '../src/ui/theme';

class MockStorage implements Storage {
  private store: Record<string, string> = {};

  get length(): number {
    return Object.keys(this.store).length;
  }

  clear(): void {
    this.store = {};
  }

  getItem(key: string): string | null {
    return this.store[key] ?? null;
  }

  key(index: number): string | null {
    return Object.keys(this.store)[index] ?? null;
  }

  removeItem(key: string): void {
    delete this.store[key];
  }

  setItem(key: string, value: string): void {
    this.store[key] = String(value);
  }
}

describe('Theme Controller & Accessibility', () => {
  let mockStorage: MockStorage;

  beforeEach(() => {
    mockStorage = new MockStorage();
    Object.defineProperty(window, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true,
    });
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
  });

  it('defaults to light theme when localStorage is empty and prefers-color-scheme is not dark', () => {
    const theme = getInitialTheme();
    expect(theme).toBe('light');
  });

  it('retrieves saved theme from localStorage', () => {
    mockStorage.setItem('shineshop_theme', 'dark');
    expect(getInitialTheme()).toBe('dark');
  });

  it('applies dark theme correctly to DOM root and updates toggle button', () => {
    const btn = document.createElement('button');
    btn.innerHTML = '<span class="theme-icon">🌙</span><span class="theme-text">Dark Mode</span>';
    const announceSpy = vi.fn();

    applyTheme('dark', btn, announceSpy, true);

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(mockStorage.getItem('shineshop_theme')).toBe('dark');
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(btn.getAttribute('aria-label')).toBe('Switch to light theme');
    expect(btn.querySelector('.theme-icon')?.textContent).toBe('☀️');
    expect(btn.querySelector('.theme-text')?.textContent).toBe('Light Mode');
    expect(announceSpy).toHaveBeenCalledWith('Theme changed to dark mode.');
  });

  it('toggles between light and dark themes on button click', () => {
    const btn = document.createElement('button');
    btn.innerHTML = '<span class="theme-icon">🌙</span><span class="theme-text">Dark Mode</span>';
    const announceSpy = vi.fn();

    const controller = setupTheme(btn, announceSpy);
    expect(controller.getTheme()).toBe('light');

    btn.click();
    expect(controller.getTheme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(mockStorage.getItem('shineshop_theme')).toBe('dark');
    expect(announceSpy).toHaveBeenCalledWith('Theme changed to dark mode.');

    btn.click();
    expect(controller.getTheme()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(mockStorage.getItem('shineshop_theme')).toBe('light');
    expect(announceSpy).toHaveBeenCalledWith('Theme changed to light mode.');
  });
});
