import {useState} from 'react';
import {motion} from 'motion/react';
import {Eye, EyeOff} from 'lucide-react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {useLoginMutation} from '@/src/features/auth/useAuth';
import {USE_MOCK_API} from '@/src/shared/api/config';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const loginMutation = useLoginMutation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const from = (location.state as {from?: string} | null)?.from || '/';

  const submitCredentials = (targetEmail: string, targetPassword: string) => {
    setFormError('');
    loginMutation.mutate(
      {email: targetEmail, password: targetPassword},
      {
        onSuccess: () => {
          navigate(from, {replace: true});
        },
        onError: (err) => {
          setFormError(err instanceof Error ? err.message : 'Не удалось войти.');
        },
      },
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginMutation.isPending) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setFormError('Введите корректный адрес электронной почты.');
      return;
    }
    if (!password) {
      setFormError('Введите пароль.');
      return;
    }

    submitCredentials(trimmedEmail, password);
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
          <h1 className="text-2xl font-bold text-[var(--sf-text)]">Вход в SoundFlow</h1>
          <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
            Доступ к вашим плейлистам, избранному и истории прослушивания.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
              Электронная почта
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
              Пароль
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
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
          </div>

          {formError && (
            <div role="alert" className="rounded-lg bg-[var(--sf-accent-soft)] px-3.5 py-2.5 text-xs text-[var(--sf-accent)] font-medium">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="w-full py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loginMutation.isPending ? 'Выполняется вход...' : 'Войти'}
          </button>

          {USE_MOCK_API && (
            <button
              type="button"
              disabled={loginMutation.isPending}
              onClick={() => submitCredentials('listener@soundflow.app', 'SoundFlow123!')}
              className="w-full py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)] hover:border-[var(--sf-accent)] transition-colors disabled:opacity-50 cursor-pointer"
            >
              Войти в готовый аккаунт
            </button>
          )}
        </form>

        <p className="text-xs text-[var(--sf-text-secondary)] text-center mt-6">
          Нет аккаунта?{' '}
          <Link to="/register" className="font-medium text-[var(--sf-accent)] hover:underline">
            Зарегистрироваться
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
