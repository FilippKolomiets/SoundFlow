import {create} from 'zustand';

export type ThemeMode = 'light' | 'dark';
export type CatalogViewMode = 'grid' | 'list';

const THEME_STORAGE_KEY = 'soundflow-theme';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

interface UiState {
  theme: ThemeMode;
  isSidebarOpen: boolean;
  isQueueOpen: boolean;
  catalogViewMode: CatalogViewMode;

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setQueueOpen: (open: boolean) => void;
  toggleQueue: () => void;
  setCatalogViewMode: (mode: CatalogViewMode) => void;
}

const initialTheme = getInitialTheme();
applyThemeToDocument(initialTheme);

export const useUiStore = create<UiState>((set, get) => ({
  theme: initialTheme,
  isSidebarOpen: false,
  isQueueOpen: false,
  catalogViewMode: 'grid',

  setTheme: (theme) => {
    applyThemeToDocument(theme);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
    set({theme});
  },

  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'light' ? 'dark' : 'light';
    get().setTheme(next);
  },

  setSidebarOpen: (open) => set({isSidebarOpen: open}),
  toggleSidebar: () => set((s) => ({isSidebarOpen: !s.isSidebarOpen})),
  setQueueOpen: (open) => set({isQueueOpen: open}),
  toggleQueue: () => set((s) => ({isQueueOpen: !s.isQueueOpen})),
  setCatalogViewMode: (mode) => set({catalogViewMode: mode}),
}));
