import {useEffect, useState} from 'react';
import {motion} from 'motion/react';
import {LogOut, Moon, Sun} from 'lucide-react';
import {useNavigate} from 'react-router-dom';
import {
  useChangePasswordMutation,
  useCurrentUser,
  useLogoutMutation,
  useUpdateProfileMutation,
} from '@/src/features/auth/useAuth';
import {useUiStore} from '@/src/stores/uiStore';

export default function SettingsPage() {
  const {data: user} = useCurrentUser();
  const updateProfile = useUpdateProfileMutation();
  const changePassword = useChangePasswordMutation();
  const logoutMutation = useLogoutMutation();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const navigate = useNavigate();

  const [username, setUsername] = useState(user?.username ?? '');
  const [nameError, setNameError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    if (user?.username) {
      setUsername(user.username);
    }
  }, [user?.username]);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (updateProfile.isPending) return;
    if ([...username.trim()].length < 2 || [...username.trim()].length > 50) {
      setNameError('Имя должно содержать от 2 до 50 символов.');
      return;
    }
    setNameError('');
    updateProfile.mutate({username: username.trim()});
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (changePassword.isPending) return;
    if (!currentPassword) {
      setPasswordError('Введите текущий пароль.');
      return;
    }
    if ([...newPassword].length < 12 || [...newPassword].length > 128) {
      setPasswordError('Новый пароль должен содержать от 12 до 128 символов.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Новые пароли не совпадают.');
      return;
    }
    setPasswordError('');
    changePassword.mutate(
      {current_password: currentPassword, new_password: newPassword},
      {
        onSuccess: () => {
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
          navigate('/login', {replace: true});
        },
        onError: (err) => {
          setPasswordError(err instanceof Error ? err.message : 'Ошибка смены пароля.');
        },
      },
    );
  };

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="max-w-2xl space-y-6 pb-8"
    >
      <div>
        <h1 className="text-2xl font-bold text-[var(--sf-text)]">Настройки</h1>
        <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
          Персональные данные, безопасность аккаунта и тема оформления.
        </p>
      </div>

      {/* Theme Selection */}
      <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--sf-text)]">Тема оформления</h2>
          <p className="text-xs text-[var(--sf-text-secondary)] mt-0.5">
            Выберите светлую палитру или спокойный графитовый тёмный режим.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-pressed={theme === 'light'}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
              theme === 'light'
                ? 'border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]'
            }`}
          >
            <Sun className="w-4 h-4" />
            Светлая
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-pressed={theme === 'dark'}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
              theme === 'dark'
                ? 'border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]'
            }`}
          >
            <Moon className="w-4 h-4" />
            Тёмная
          </button>
        </div>
      </section>

      {/* Update Username */}
      <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--sf-text)] mb-4">Имя пользователя</h2>
        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <div>
            <label htmlFor="settings-username" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
              Отображаемое имя
            </label>
            <input
              id="settings-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
            />
            {nameError && <p className="text-xs text-[var(--sf-accent)] mt-1">{nameError}</p>}
          </div>
          <button
            type="submit"
            disabled={updateProfile.isPending}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {updateProfile.isPending ? 'Сохранение...' : 'Сохранить имя'}
          </button>
        </form>
      </section>

      {/* Change Password */}
      <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--sf-text)] mb-4">Смена пароля</h2>
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label htmlFor="cur-pass" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
              Текущий пароль
            </label>
            <input
              id="cur-pass"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-pass" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
                Новый пароль
              </label>
              <input
                id="new-pass"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
              />
            </div>

            <div>
              <label htmlFor="confirm-new-pass" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
                Подтверждение
              </label>
              <input
                id="confirm-new-pass"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
              />
            </div>
          </div>

          {passwordError && <p className="text-xs text-[var(--sf-accent)]">{passwordError}</p>}

          <button
            type="submit"
            disabled={changePassword.isPending}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {changePassword.isPending ? 'Обновление...' : 'Изменить пароль'}
          </button>
        </form>
      </section>

      {/* Sign Out */}
      <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--sf-text)]">Выход из аккаунта</h2>
          <p className="text-xs text-[var(--sf-text-secondary)] mt-0.5">
            Завершить текущую сессию на этом устройстве.
          </p>
        </div>
        <button
          type="button"
          disabled={logoutMutation.isPending}
          onClick={() =>
            logoutMutation.mutate(undefined, {
              onSuccess: () => navigate('/'),
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-accent)] hover:bg-[var(--sf-accent-soft)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Выйти
        </button>
      </section>
    </motion.div>
  );
}
