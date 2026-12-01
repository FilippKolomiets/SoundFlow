import type {ReactNode} from 'react';
import {AlertCircle, Lock, Music2, RefreshCw, ShieldAlert} from 'lucide-react';
import {Link} from 'react-router-dom';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({title, description, action, icon}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)]">
      <div className="w-11 h-11 rounded-full bg-[var(--sf-surface-muted)] flex items-center justify-center text-[var(--sf-text-secondary)] mb-4">
        {icon ?? <Music2 className="w-5 h-5" />}
      </div>
      <h3 className="text-base font-semibold text-[var(--sf-text)] mb-1.5">{title}</h3>
      <p className="text-sm text-[var(--sf-text-secondary)] max-w-md mb-5">{description}</p>
      {action}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Не удалось загрузить данные',
  message = 'Проверьте подключение к серверу и повторите попытку.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center text-center py-10 px-6 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)]"
    >
      <div className="w-10 h-10 rounded-full bg-[var(--sf-accent-soft)] flex items-center justify-center text-[var(--sf-accent)] mb-3">
        <AlertCircle className="w-5 h-5" />
      </div>
      <h3 className="text-base font-semibold text-[var(--sf-text)] mb-1">{title}</h3>
      <p className="text-sm text-[var(--sf-text-secondary)] max-w-md mb-4">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Повторить
        </button>
      )}
    </div>
  );
}

export function AuthRequiredView({message = 'Войдите в аккаунт, чтобы открыть этот раздел.'}: {message?: string}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] max-w-lg mx-auto my-8">
      <div className="w-11 h-11 rounded-full bg-[var(--sf-accent-soft)] flex items-center justify-center text-[var(--sf-accent)] mb-4">
        <Lock className="w-5 h-5" />
      </div>
      <h2 className="text-lg font-semibold text-[var(--sf-text)] mb-2">Требуется авторизация</h2>
      <p className="text-sm text-[var(--sf-text-secondary)] mb-6">{message}</p>
      <div className="flex items-center gap-3">
        <Link
          to="/login"
          className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors whitespace-nowrap shrink-0"
        >
          Войти
        </Link>
        <Link
          to="/register"
          className="px-5 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors whitespace-nowrap shrink-0"
        >
          Регистрация
        </Link>
      </div>
    </div>
  );
}

export function ForbiddenView() {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] max-w-lg mx-auto my-8">
      <div className="w-11 h-11 rounded-full bg-[var(--sf-accent-soft)] flex items-center justify-center text-[var(--sf-accent)] mb-4">
        <ShieldAlert className="w-5 h-5" />
      </div>
      <h2 className="text-lg font-semibold text-[var(--sf-text)] mb-2">Доступ ограничен</h2>
      <p className="text-sm text-[var(--sf-text-secondary)] mb-6">
        Этот раздел доступен только пользователям с правами администратора.
      </p>
      <Link
        to="/"
        className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors whitespace-nowrap shrink-0"
      >
        На главную
      </Link>
    </div>
  );
}
