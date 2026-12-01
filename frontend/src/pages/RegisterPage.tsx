import {useState} from 'react';
import {motion} from 'motion/react';
import {Eye, EyeOff} from 'lucide-react';
import {Link, useNavigate} from 'react-router-dom';
import {useRegisterMutation} from '@/src/features/auth/useAuth';
import {ApiError} from '@/src/shared/api/errors';

export default function RegisterPage() {
  const navigate = useNavigate();
  const registerMutation = useRegisterMutation();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (registerMutation.isPending) return;

    const nextErrors: Record<string, string> = {};
    if ([...username.trim()].length < 2 || [...username.trim()].length > 50) {
      nextErrors.username = 'Имя пользователя должно содержать от 2 до 50 символов.';
    }
    if (!email.trim().includes('@')) {
      nextErrors.email = 'Введите корректный email.';
    }
    if ([...password].length < 12 || [...password].length > 128) {
      nextErrors.password = 'Пароль должен содержать от 12 до 128 символов.';
    }
    if (password !== passwordConfirm) {
      nextErrors.password_confirm = 'Пароли не совпадают.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setGeneralError('');
      return;
    }

    setErrors({});
    setGeneralError('');
    registerMutation.mutate(
      {
        username: username.trim(),
        email: email.trim(),
        password,
      },
      {
        onSuccess: () => {
          navigate('/', {replace: true});
        },
        onError: (err) => {
          if (err instanceof ApiError && err.fieldErrors) {
            setErrors(err.fieldErrors);
          }
          setGeneralError(err instanceof Error ? err.message : 'Ошибка регистрации.');
        },
      },
    );
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-8 px-4">
      <motion.div
        initial={{opacity: 0, y: 8}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
        className="w-full max-w-md rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-6 sm:p-8"
      >
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[var(--sf-text)]">Регистрация</h1>
          <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
            Создайте аккаунт SoundFlow для сохранения музыки и плейлистов.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reg-username" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
              Имя пользователя
            </label>
            <input
              id="reg-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Алина Соколова"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
            />
            {errors.username && <p className="text-xs text-[var(--sf-accent)] mt-1">{errors.username}</p>}
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
              Электронная почта
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
            />
            {errors.email && <p className="text-xs text-[var(--sf-accent)] mt-1">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
              Пароль
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="От 12 до 128 символов"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-[var(--sf-accent)] mt-1">{errors.password}</p>}
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
              Подтверждение пароля
            </label>
            <div className="relative">
              <input
                id="reg-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                placeholder="Повторите пароль"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Скрыть подтверждение пароля' : 'Показать подтверждение пароля'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] cursor-pointer"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password_confirm && (
              <p className="text-xs text-[var(--sf-accent)] mt-1">{errors.password_confirm}</p>
            )}
          </div>

          {generalError && (
            <div role="alert" className="rounded-lg bg-[var(--sf-accent-soft)] px-3.5 py-2.5 text-xs text-[var(--sf-accent)] font-medium">
              {generalError}
            </div>
          )}

          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="w-full py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {registerMutation.isPending ? 'Создание аккаунта...' : 'Зарегистрироваться'}
          </button>
        </form>

        <p className="text-xs text-[var(--sf-text-secondary)] text-center mt-6">
          Уже есть аккаунт?{' '}
          <Link to="/login" className="font-medium text-[var(--sf-accent)] hover:underline">
            Войти
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
