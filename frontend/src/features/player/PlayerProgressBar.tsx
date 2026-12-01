import {audioController, useAudioProgress} from '@/src/features/player/audioController';
import {usePlayerStore} from '@/src/stores/playerStore';
import {formatDuration} from '@/src/shared/utils/format';

export function PlayerProgressBar() {
  const {currentTime, duration} = useAudioProgress();
  const fallbackDuration = usePlayerStore((s) => s.duration);
  const hasTrack = usePlayerStore((s) => Boolean(s.currentTrack));

  const effectiveDuration = duration > 0 ? duration : fallbackDuration;
  const percent =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100))
      : 0;

  return (
    <div className="flex items-center gap-2.5 w-full max-w-md">
      <span className="text-[11px] font-mono-tabular text-[var(--sf-text-secondary)] w-9 text-right shrink-0">
        {formatDuration(currentTime)}
      </span>
      <div className="relative flex-1 flex items-center">
        <input
          type="range"
          min={0}
          max={effectiveDuration || 1}
          step={0.1}
          value={Math.min(currentTime, effectiveDuration || 1)}
          disabled={!hasTrack}
          onChange={(e) => audioController.seek(Number(e.target.value))}
          aria-label="Прогресс воспроизведения"
          style={{
            background: `linear-gradient(to right, var(--sf-accent) ${percent}%, var(--sf-border) ${percent}%)`,
          }}
          className="sf-range w-full h-1 rounded-full disabled:opacity-40"
        />
      </div>
      <span className="text-[11px] font-mono-tabular text-[var(--sf-text-secondary)] w-9 shrink-0">
        {formatDuration(effectiveDuration)}
      </span>
    </div>
  );
}
