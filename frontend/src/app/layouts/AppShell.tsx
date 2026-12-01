import {Suspense, useState} from 'react';
import {
  Clock,
  Disc3,
  Heart,
  Home,
  Library,
  ListMusic,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Shield,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import {Link, NavLink, Outlet, useNavigate} from 'react-router-dom';
import {PlayerBar} from '@/src/features/player/PlayerBar';
import {QueueDrawer} from '@/src/features/player/QueueDrawer';
import {PlaylistModalProvider} from '@/src/features/playlists/PlaylistModalContext';
import {ToastContainer} from '@/src/shared/ui/ToastContainer';
import {SkeletonBlock} from '@/src/shared/ui/Skeleton';
import {useCurrentUser, useLogoutMutation} from '@/src/features/auth/useAuth';
import {useUiStore} from '@/src/stores/uiStore';

const MAIN_NAV = [
  {to: '/', label: 'Главная', icon: Home, end: true},
  {to: '/search', label: 'Поиск', icon: Search},
  {to: '/catalog', label: 'Каталог', icon: Disc3},
];

const LIBRARY_NAV = [
  {to: '/library', label: 'Моя библиотека', icon: Library, end: true},
  {to: '/library/likes', label: 'Избранное', icon: Heart},
  {to: '/library/history', label: 'История', icon: Clock},
  {to: '/playlists', label: 'Плейлисты', icon: ListMusic},
];

export function AppShell() {
  const {data: user} = useCurrentUser();
  const logoutMutation = useLogoutMutation();
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const isSidebarOpen = useUiStore((s) => s.isSidebarOpen);
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);
  const [quickSearch, setQuickSearch] = useState('');
  const navigate = useNavigate();

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
    setSidebarOpen(false);
  };

  const navLinkClass = ({isActive}: {isActive: boolean}) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
        : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full py-5 px-3">
      <div className="px-3 mb-6 flex items-center justify-between">
        <Link
          to="/"
          onClick={() => setSidebarOpen(false)}
          className="font-display text-lg font-bold tracking-tight text-[var(--sf-text)] whitespace-nowrap shrink-0"
        >
          SoundFlow
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Закрыть меню"
          className="lg:hidden p-1.5 rounded-lg text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Основная навигация" className="space-y-1 mb-6">
        {MAIN_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={navLinkClass}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="px-3 mb-2 text-xs font-medium text-[var(--sf-text-secondary)]">
        Коллекция
      </div>
      <nav aria-label="Личная библиотека" className="space-y-1 mb-6">
        {LIBRARY_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={navLinkClass}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {user?.role === 'admin' && (
        <div className="mb-6">
          <div className="px-3 mb-2 text-xs font-medium text-[var(--sf-text-secondary)]">
            Управление
          </div>
          <NavLink
            to="/admin"
            onClick={() => setSidebarOpen(false)}
            className={navLinkClass}
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>Админ-панель</span>
          </NavLink>
        </div>
      )}

      <div className="mt-auto pt-4 border-t border-[var(--sf-border)] space-y-1">
        <NavLink
          to="/settings"
          onClick={() => setSidebarOpen(false)}
          className={navLinkClass}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Настройки</span>
        </NavLink>

        {user && (
          <NavLink
            to="/profile"
            onClick={() => setSidebarOpen(false)}
            className={navLinkClass}
          >
            <UserIcon className="w-4 h-4 shrink-0" />
            <span className="truncate">{user.username}</span>
          </NavLink>
        )}
      </div>
    </div>
  );

  return (
    <PlaylistModalProvider>
      <div className="min-h-screen flex flex-col bg-[var(--sf-bg)] text-[var(--sf-text)]">
        <div className="flex-1 flex min-h-0">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block w-60 shrink-0 border-r border-[var(--sf-border)] bg-[var(--sf-surface)] sticky top-0 h-[calc(100vh-76px)] overflow-y-auto">
            {sidebarContent}
          </aside>

          {/* Mobile Drawer */}
          {isSidebarOpen && (
            <div className="fixed inset-0 z-40 lg:hidden flex">
              <div
                className="fixed inset-0 bg-black/40"
                onClick={() => setSidebarOpen(false)}
              />
              <aside className="relative z-10 w-64 max-w-[80vw] bg-[var(--sf-surface)] border-r border-[var(--sf-border)] h-full overflow-y-auto">
                {sidebarContent}
              </aside>
            </div>
          )}

          {/* Main Column */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Top Bar */}
            <header className="sticky top-0 z-20 flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-8 h-14 border-b border-[var(--sf-border)] bg-[var(--sf-bg)]/95 backdrop-blur-sm">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Открыть навигацию"
                  className="lg:hidden p-2 rounded-lg text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </button>

                <form onSubmit={handleQuickSearch} className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[var(--sf-text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    placeholder="Поиск треков, исполнителей, альбомов..."
                    aria-label="Быстрый поиск по каталогу"
                    className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] placeholder:text-[var(--sf-text-secondary)] focus:border-[var(--sf-accent)] transition-colors"
                  />
                </form>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
                  className="p-2 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] transition-colors cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                {user ? (
                  <div className="flex items-center gap-2">
                    <Link
                      to="/profile"
                      className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors whitespace-nowrap shrink-0"
                    >
                      <UserIcon className="w-3.5 h-3.5 text-[var(--sf-accent)]" />
                      <span className="max-w-[140px] truncate">{user.username}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => logoutMutation.mutate()}
                      aria-label="Выйти из аккаунта"
                      className="p-2 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-accent)] transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <Link
                    to="/login"
                    className="px-4 py-1.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors whitespace-nowrap shrink-0"
                  >
                    Войти
                  </Link>
                )}
              </div>
            </header>

            {/* Page Content */}
            <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto">
              <Suspense
                fallback={
                  <div className="space-y-6">
                    <SkeletonBlock className="h-44 w-full rounded-xl" />
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      <SkeletonBlock className="h-56 rounded-xl" />
                      <SkeletonBlock className="h-56 rounded-xl" />
                      <SkeletonBlock className="h-56 rounded-xl" />
                      <SkeletonBlock className="h-56 rounded-xl" />
                    </div>
                  </div>
                }
              >
                <Outlet />
              </Suspense>
            </main>
          </div>
        </div>

        <QueueDrawer />
        <PlayerBar />
        <ToastContainer />
      </div>
    </PlaylistModalProvider>
  );
}
