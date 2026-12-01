import {useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {Disc3, ListEnd, ListPlus, ListVideo, MoreHorizontal, User} from 'lucide-react';
import {useNavigate} from 'react-router-dom';
import {usePlayerStore} from '@/src/stores/playerStore';
import {useToastStore} from '@/src/stores/toastStore';
import type {Track} from '@/src/shared/types/api';

interface TrackContextMenuProps {
  track: Track;
  onAddToPlaylist: (track: Track) => void;
}

export function TrackContextMenu({track, onAddToPlaylist}: TrackContextMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const addNextInQueue = usePlayerStore((s) => s.addNextInQueue);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const pushToast = useToastStore((s) => s.push);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={`Действия для ${track.title}`}
        aria-expanded={open}
        aria-haspopup="menu"
        className="p-2 rounded-lg text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{opacity: 0, scale: 0.96, y: -4}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.96, y: -4}}
            transition={{duration: 0.14, ease: [0.16, 1, 0.3, 1]}}
            className="absolute right-0 top-full mt-1 z-40 w-56 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-1.5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                addNextInQueue(track);
                pushToast('info', `«${track.title}» воспроизведётся следующим`);
                setOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors text-left cursor-pointer"
            >
              <ListVideo className="w-4 h-4 text-[var(--sf-text-secondary)] shrink-0" />
              Воспроизвести следующим
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                addToQueue(track);
                pushToast('info', `«${track.title}» добавлен в очередь`);
                setOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors text-left cursor-pointer"
            >
              <ListEnd className="w-4 h-4 text-[var(--sf-text-secondary)] shrink-0" />
              Добавить в очередь
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onAddToPlaylist(track);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors text-left cursor-pointer"
            >
              <ListPlus className="w-4 h-4 text-[var(--sf-text-secondary)] shrink-0" />
              Добавить в плейлист
            </button>

            <div className="my-1 border-t border-[var(--sf-border)]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigate(`/artists/${track.artist.id}`);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors text-left cursor-pointer"
            >
              <User className="w-4 h-4 text-[var(--sf-text-secondary)] shrink-0" />
              Перейти к исполнителю
            </button>

            {track.album && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  navigate(`/albums/${track.album!.id}`);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors text-left cursor-pointer"
              >
                <Disc3 className="w-4 h-4 text-[var(--sf-text-secondary)] shrink-0" />
                Перейти к альбому
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
