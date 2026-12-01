import {useEffect, useState} from 'react';
import {catalogApi} from '@/src/shared/api/endpoints';
import {usePlayerStore} from '@/src/stores/playerStore';
import type {Track, UpdateHistoryPayload} from '@/src/shared/types/api';

type TimeListener = (time: number, duration: number) => void;
type HistorySender = (sessionId: string, payload: UpdateHistoryPayload) => void;

interface ActiveHistorySession {
  sessionId: string;
  trackId: number;
  startedAt: string;
  lastTickMs: number | null;
  accumulatedMs: number;
  lastReportedSec: number;
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

class AudioController {
  private audio: HTMLAudioElement | null = null;
  private listeners = new Set<TimeListener>();
  private currentTime = 0;
  private currentDuration = 0;
  private currentLoadedTrackId: number | null = null;
  private currentStreamUrl = '';
  private loadAbort: AbortController | null = null;

  private historyEnabled = false;
  private historySender: HistorySender | null = null;
  private activeSession: ActiveHistorySession | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  getElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return null;
    }
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'metadata';
      this.bindEvents(this.audio);
    }
    return this.audio;
  }

  configureHistory(enabled: boolean, sender: HistorySender | null) {
    if (!enabled) {
      this.stopHeartbeat();
      this.activeSession = null;
    }
    this.historyEnabled = enabled;
    this.historySender = sender;
  }

  stopAndReset() {
    this.flushHistory(true);
    this.stopHeartbeat();
    this.activeSession = null;
    this.loadAbort?.abort();
    const audio = this.audio;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    this.currentTime = 0;
    this.currentDuration = 0;
    this.currentLoadedTrackId = null;
    this.currentStreamUrl = '';
    this.emitTime();
  }

  private emitTime() {
    for (const listener of this.listeners) {
      listener(this.currentTime, this.currentDuration);
    }
  }

  subscribeTime(listener: TimeListener): () => void {
    this.listeners.add(listener);
    listener(this.currentTime, this.currentDuration);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private startSessionForTrack(trackId: number) {
    this.flushHistory(true);
    if (!this.historyEnabled) {
      this.activeSession = null;
      return;
    }
    this.activeSession = {
      sessionId: generateUuid(),
      trackId,
      startedAt: new Date().toISOString(),
      lastTickMs: null,
      accumulatedMs: 0,
      lastReportedSec: -1,
    };
    this.startHeartbeat();
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.activeSession && this.activeSession.lastTickMs !== null) {
        this.flushHistory(false);
      }
    }, 30_000);
  }

  private stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private accumulateElapsed() {
    if (!this.activeSession || this.activeSession.lastTickMs === null) return;
    const now = Date.now();
    this.activeSession.accumulatedMs += Math.max(0, now - this.activeSession.lastTickMs);
    this.activeSession.lastTickMs = now;
  }

  private flushHistory(isEnded: boolean) {
    if (!this.historyEnabled || !this.historySender || !this.activeSession) {
      return;
    }
    this.accumulateElapsed();
    const listenedSeconds = Math.floor(this.activeSession.accumulatedMs / 1000);

    if (!isEnded && listenedSeconds === this.activeSession.lastReportedSec) {
      return;
    }
    if (isEnded && listenedSeconds === 0 && this.activeSession.lastReportedSec === -1) {
      return;
    }

    this.activeSession.lastReportedSec = listenedSeconds;
    this.historySender(this.activeSession.sessionId, {
      track_id: this.activeSession.trackId,
      started_at: this.activeSession.startedAt,
      ended_at: isEnded ? new Date().toISOString() : null,
      listened_seconds: listenedSeconds,
    });
  }

  private bindEvents(audio: HTMLAudioElement) {
    const store = usePlayerStore;

    audio.addEventListener('loadstart', () => {
      store.getState().setStatus('loading');
    });

    audio.addEventListener('waiting', () => {
      this.accumulateElapsed();
      if (this.activeSession) this.activeSession.lastTickMs = null;
      store.getState().setStatus('buffering');
    });

    audio.addEventListener('loadedmetadata', () => {
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : store.getState().currentTrack?.duration_seconds ?? 0;
      this.currentDuration = dur;
      store.getState().setDuration(dur);
      this.emitTime();
    });

    audio.addEventListener('playing', () => {
      store.getState().setStatus('playing');
      if (this.activeSession) {
        this.activeSession.lastTickMs = Date.now();
        if (this.activeSession.lastReportedSec === -1) {
          this.flushHistory(false);
        }
      }
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
    });

    audio.addEventListener('pause', () => {
      if (this.activeSession) {
        this.accumulateElapsed();
        this.activeSession.lastTickMs = null;
        if (!audio.ended) {
          this.flushHistory(false);
        }
      }
      if (!audio.ended && store.getState().status !== 'error') {
        store.getState().setStatus('paused');
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'paused';
        }
      }
    });

    audio.addEventListener('timeupdate', () => {
      this.currentTime = audio.currentTime;
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : store.getState().duration;
      this.currentDuration = dur;
      this.emitTime();
    });

    audio.addEventListener('ended', () => {
      this.flushHistory(true);
      this.stopHeartbeat();
      this.activeSession = null;
      const advanced = store.getState().nextTrack(true);
      if (!advanced) {
        this.currentTime = 0;
        this.emitTime();
      }
    });

    audio.addEventListener('error', () => {
      this.flushHistory(true);
      store
        .getState()
        .setStatus(
          'error',
          'Не удалось воспроизвести аудиопоток. Источник недоступен или повреждён.',
        );
    });
  }

  async loadAndPlay(track: Track) {
    const audio = this.getElement();
    if (!audio) return;

    this.currentTime = 0;
    this.currentDuration = track.duration_seconds;
    this.emitTime();
    this.updateMediaSession(track);

    if (!track.is_available) {
      usePlayerStore
        .getState()
        .setStatus('error', 'Эта композиция временно недоступна для воспроизведения.');
      return;
    }

    this.loadAbort?.abort();
    this.loadAbort = new AbortController();

    this.startSessionForTrack(track.id);

    try {
      usePlayerStore.getState().setStatus('loading');
      const streamInfo = await catalogApi.getTrackStream(track.id, this.loadAbort.signal);

      if (this.currentLoadedTrackId !== track.id || this.currentStreamUrl !== streamInfo.stream_url) {
        audio.src = streamInfo.stream_url;
        this.currentLoadedTrackId = track.id;
        this.currentStreamUrl = streamInfo.stream_url;
        audio.load();
      } else {
        audio.currentTime = 0;
      }

      const {volume, isMuted} = usePlayerStore.getState();
      audio.volume = volume;
      audio.muted = isMuted;
      await audio.play();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        usePlayerStore.getState().setStatus('paused');
        return;
      }
      usePlayerStore
        .getState()
        .setStatus(
          'error',
          err instanceof Error ? err.message : 'Не удалось загрузить аудиопоток.',
        );
    }
  }

  async togglePlayPause() {
    const audio = this.getElement();
    const {currentTrack, status} = usePlayerStore.getState();
    if (!audio || !currentTrack) return;

    if (status === 'playing' || status === 'buffering') {
      audio.pause();
      return;
    }

    if (status === 'error' || !this.currentStreamUrl) {
      await this.loadAndPlay(currentTrack);
      return;
    }

    try {
      await audio.play();
    } catch {
      usePlayerStore
        .getState()
        .setStatus('error', 'Ошибка возобновления воспроизведения.');
    }
  }

  seek(seconds: number) {
    const audio = this.getElement();
    if (!audio) return;
    const clamped = Math.max(0, Math.min(this.currentDuration || 0, seconds));
    audio.currentTime = clamped;
    this.currentTime = clamped;
    this.emitTime();
  }

  syncVolume(volume: number, isMuted: boolean) {
    const audio = this.getElement();
    if (!audio) return;
    audio.volume = Math.max(0, Math.min(1, volume));
    audio.muted = isMuted;
  }

  private updateMediaSession(track: Track) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist.name,
        album: track.album?.title ?? '',
        artwork: track.cover_url
          ? [{src: track.cover_url, sizes: '512x512', type: 'image/jpeg'}]
          : [],
      });

      navigator.mediaSession.setActionHandler('play', () => {
        void this.togglePlayPause();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        this.getElement()?.pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        usePlayerStore.getState().prevTrack();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        usePlayerStore.getState().nextTrack(false);
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          this.seek(details.seekTime);
        }
      });
    } catch {
      // MediaSession might be partially restricted in some iframes
    }
  }
}

export const audioController = new AudioController();

export function useAudioProgress(): {currentTime: number; duration: number} {
  const [progress, setProgress] = useState({currentTime: 0, duration: 0});

  useEffect(() => {
    return audioController.subscribeTime((time, dur) => {
      setProgress({currentTime: time, duration: dur});
    });
  }, []);

  return progress;
}
