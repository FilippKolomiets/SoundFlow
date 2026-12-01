import {Link} from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4 py-12">
      <p className="text-sm font-mono-tabular text-[var(--sf-accent)] mb-2">404</p>
      <h1 className="text-2xl font-bold text-[var(--sf-text)] mb-2">Страница не найдена</h1>
      <p className="text-sm text-[var(--sf-text-secondary)] max-w-md mb-6">
        Возможно, ссылка устарела или композиция была перемещена.
      </p>
      <Link
        to="/"
        className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors"
      >
        Вернуться на главную
      </Link>
    </div>
  );
}
