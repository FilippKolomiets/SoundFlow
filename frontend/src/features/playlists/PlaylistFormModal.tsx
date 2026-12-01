import {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {X} from 'lucide-react';

interface PlaylistFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialName?: string;
  initialDescription?: string;
  initialPublic?: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (values: {name: string; description: string | null; is_public: boolean}) => void;
}

export function PlaylistFormModal({
  isOpen,
  mode,
  initialName = '',
  initialDescription = '',
  initialPublic = false,
  isSubmitting = false,
  onClose,
  onSubmit,
}: PlaylistFormModalProps) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [isPublic, setIsPublic] = useState(initialPublic);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setDescription(initialDescription);
      setIsPublic(initialPublic);
      setError('');
    }
  }, [isOpen, initialName, initialDescription, initialPublic]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.15}}
            className="fixed inset-0 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="playlist-form-title"
            initial={{opacity: 0, scale: 0.97, y: 6}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.97, y: 6}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="relative z-10 w-full max-w-md rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5 shadow-lg"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 id="playlist-form-title" className="text-base font-semibold text-[var(--sf-text)]">
                {mode === 'create' ? 'Новый плейлист' : 'Редактировать плейлист'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                className="p-1.5 rounded-lg text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim()) {
                  setError('Введите название плейлиста');
                  return;
                }
                onSubmit({
                  name: name.trim(),
                  description: description.trim() || null,
                  is_public: isPublic,
                });
              }}
              className="space-y-4"
            >
              <div>
                <label htmlFor="pl-name-input" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
                  Название
                </label>
                <input
                  id="pl-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder="Например, Утренняя акустика"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
                />
                {error && <p className="text-xs text-[var(--sf-accent)] mt-1">{error}</p>}
              </div>

              <div>
                <label htmlFor="pl-desc-input" className="block text-xs font-medium text-[var(--sf-text-secondary)] mb-1.5">
                  Описание
                </label>
                <textarea
                  id="pl-desc-input"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Краткое описание настроения или подборки"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)] resize-none"
                />
              </div>

              <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[var(--sf-text)]">Публичный доступ</div>
                  <div className="text-xs text-[var(--sf-text-secondary)]">
                    Плейлист будет виден другим слушателям
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="w-4 h-4 accent-[var(--sf-accent)]"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'Сохранение...' : mode === 'create' ? 'Создать' : 'Сохранить'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
