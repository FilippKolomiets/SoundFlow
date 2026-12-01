import {motion} from 'motion/react';
import {Calendar, Heart, ListMusic, Mail, Settings} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useCurrentUser} from '@/src/features/auth/useAuth';
import {SkeletonBlock} from '@/src/shared/ui/Skeleton';
import {formatDate} from '@/src/shared/utils/format';

export default function ProfilePage() {
  const {data: user, isLoading} = useCurrentUser();

  if (isLoading || !user) {
    return (
      <div className="max-w-2xl space-y-6">
        <SkeletonBlock className="h-44 rounded-xl" />
        <SkeletonBlock className="h-28 rounded-xl" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="max-w-3xl space-y-6 pb-8"
    >
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[var(--sf-text)]">Профиль</h1>
        <Link
          to="/settings"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors"
        >
          <Settings className="w-4 h-4" />
          Настройки
        </Link>
      </div>

      <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-6 space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[var(--sf-accent-soft)] text-[var(--sf-accent)] flex items-center justify-center font-display text-2xl font-bold shrink-0">
            {user.username.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-[var(--sf-text)] truncate">{user.username}</h2>
            <p className="text-sm text-[var(--sf-text-secondary)]">
              {user.role === 'admin' ? 'Администратор' : 'Слушатель'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--sf-border)]">
          <div className="flex items-center gap-3">
            <Mail className="w-4 h-4 text-[var(--sf-text-secondary)] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs text-[var(--sf-text-secondary)]">Электронная почта</div>
              <div className="text-sm font-medium text-[var(--sf-text)] truncate">{user.email}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Calendar className="w-4 h-4 text-[var(--sf-text-secondary)] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs text-[var(--sf-text-secondary)]">Дата регистрации</div>
              <div className="text-sm font-medium text-[var(--sf-text)]">
                {formatDate(user.created_at)}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/playlists"
          className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5 hover:border-[var(--sf-accent)] transition-colors"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[var(--sf-text-secondary)]">Плейлисты</span>
            <ListMusic className="w-4 h-4 text-[var(--sf-text-secondary)]" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-[var(--sf-text)]">
            {user.playlists_count}
          </div>
        </Link>

        <Link
          to="/library/likes"
          className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5 hover:border-[var(--sf-accent)] transition-colors"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[var(--sf-text-secondary)]">
              Понравившиеся треки
            </span>
            <Heart className="w-4 h-4 text-[var(--sf-accent)]" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-[var(--sf-text)]">
            {user.likes_count}
          </div>
        </Link>
      </section>
    </motion.div>
  );
}
