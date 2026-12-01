import {create} from 'zustand';
import type {Track} from '@/src/shared/types/api';

export type PlayerStatus =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'ended'
  | 'error';

export type RepeatMode = 'off' | 'all' | 'one';

interface PlayerState {
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  status: PlayerStatus;
  errorMessage: string | null;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  duration: number;
  playNonce: number;

  playTrack: (track: Track, queueList?: Track[]) => void;
  playQueue: (tracks: Track[], startIndex?: number, shuffle?: boolean) => void;
  addNextInQueue: (track: Track) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  resetPlayer: () => void;
  jumpToIndex: (index: number) => void;
  nextTrack: (autoAdvance?: boolean) => boolean;
  prevTrack: () => void;
  setStatus: (status: PlayerStatus, errorMessage?: string | null) => void;
  setDuration: (duration: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  syncTrackLike: (trackId: number, isLiked: boolean) => void;
}

function pickRandomIndex(length: number, excludeIndex: number): number {
  if (length <= 1) return 0;
  let candidate = Math.floor(Math.random() * length);
  if (candidate === excludeIndex) {
    candidate = (candidate + 1) % length;
  }
  return candidate;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrack: null,
  queue: [],
  currentIndex: -1,
  status: 'idle',
  errorMessage: null,
  volume: 0.78,
  isMuted: false,
  isShuffle: false,
  repeatMode: 'off',
  duration: 0,
  playNonce: 0,

  playTrack: (track, queueList) => {
    const baseQueue = queueList && queueList.length > 0 ? [...queueList] : [track];
    let index = baseQueue.findIndex((t) => t.id === track.id);
    if (index === -1) {
      baseQueue.unshift(track);
      index = 0;
    }
    set((state) => ({
      currentTrack: baseQueue[index] ?? track,
      queue: baseQueue,
      currentIndex: index,
      status: 'loading',
      errorMessage: null,
      duration: track.duration_seconds,
      playNonce: state.playNonce + 1,
    }));
  },

  playQueue: (tracks, startIndex = 0, shuffle = false) => {
    if (tracks.length === 0) return;
    const list = [...tracks];
    const safeIndex = shuffle
      ? Math.floor(Math.random() * list.length)
      : Math.max(0, Math.min(list.length - 1, startIndex));
    const chosen = list[safeIndex]!;
    set((state) => ({
      currentTrack: chosen,
      queue: list,
      currentIndex: safeIndex,
      isShuffle: shuffle ? true : state.isShuffle,
      status: 'loading',
      errorMessage: null,
      duration: chosen.duration_seconds,
      playNonce: state.playNonce + 1,
    }));
  },

  addNextInQueue: (track) => {
    const {queue, currentIndex, currentTrack} = get();
    if (!currentTrack) {
      get().playTrack(track);
      return;
    }
    const nextQueue = [...queue];
    const existingIndex = nextQueue.findIndex((t) => t.id === track.id);
    let adjustedCurrent = currentIndex;

    if (existingIndex !== -1 && existingIndex !== currentIndex) {
      nextQueue.splice(existingIndex, 1);
      if (existingIndex < currentIndex) {
        adjustedCurrent -= 1;
      }
    }

    if (existingIndex !== currentIndex) {
      nextQueue.splice(adjustedCurrent + 1, 0, track);
    }

    set({queue: nextQueue, currentIndex: adjustedCurrent});
  },

  addToQueue: (track) => {
    const {queue, currentTrack} = get();
    if (!currentTrack) {
      get().playTrack(track);
      return;
    }
    if (queue.some((t) => t.id === track.id)) {
      return;
    }
    set({queue: [...queue, track]});
  },

  removeFromQueue: (index) => {
    const {queue, currentIndex} = get();
    if (index < 0 || index >= queue.length) return;
    const nextQueue = queue.filter((_, i) => i !== index);
    if (nextQueue.length === 0) {
      get().resetPlayer();
      return;
    }

    if (index === currentIndex) {
      const nextIdx = Math.min(index, nextQueue.length - 1);
      const nextTrack = nextQueue[nextIdx]!;
      set((state) => ({
        queue: nextQueue,
        currentIndex: nextIdx,
        currentTrack: nextTrack,
        status: 'loading',
        errorMessage: null,
        duration: nextTrack.duration_seconds,
        playNonce: state.playNonce + 1,
      }));
      return;
    }

    const adjustedIndex = index < currentIndex ? currentIndex - 1 : currentIndex;
    set({queue: nextQueue, currentIndex: adjustedIndex});
  },

  clearQueue: () => {
    const {currentTrack} = get();
    if (!currentTrack) {
      set({queue: [], currentIndex: -1});
      return;
    }
    set({queue: [currentTrack], currentIndex: 0});
  },

  resetPlayer: () =>
    set({
      currentTrack: null,
      queue: [],
      currentIndex: -1,
      status: 'idle',
      errorMessage: null,
      duration: 0,
    }),

  jumpToIndex: (index) => {
    const {queue} = get();
    const target = queue[index];
    if (!target) return;
    set((state) => ({
      currentIndex: index,
      currentTrack: target,
      status: 'loading',
      errorMessage: null,
      duration: target.duration_seconds,
      playNonce: state.playNonce + 1,
    }));
  },

  nextTrack: (autoAdvance = false) => {
    const {queue, currentIndex, isShuffle, repeatMode} = get();
    if (queue.length === 0) return false;

    if (autoAdvance && repeatMode === 'one') {
      set((state) => ({
        status: 'loading',
        errorMessage: null,
        playNonce: state.playNonce + 1,
      }));
      return true;
    }

    let nextIndex = currentIndex + 1;
    if (isShuffle && queue.length > 1) {
      nextIndex = pickRandomIndex(queue.length, currentIndex);
    } else if (nextIndex >= queue.length) {
      if (repeatMode === 'all' || !autoAdvance) {
        nextIndex = 0;
      } else {
        set({status: 'ended'});
        return false;
      }
    }

    const next = queue[nextIndex]!;
    set((state) => ({
      currentIndex: nextIndex,
      currentTrack: next,
      status: 'loading',
      errorMessage: null,
      duration: next.duration_seconds,
      playNonce: state.playNonce + 1,
    }));
    return true;
  },

  prevTrack: () => {
    const {queue, currentIndex, repeatMode} = get();
    if (queue.length === 0) return;

    let prevIndex = currentIndex - 1;
    if (prevIndex < 0) {
      prevIndex = repeatMode === 'all' ? queue.length - 1 : 0;
    }
    const target = queue[prevIndex]!;
    set((state) => ({
      currentIndex: prevIndex,
      currentTrack: target,
      status: 'loading',
      errorMessage: null,
      duration: target.duration_seconds,
      playNonce: state.playNonce + 1,
    }));
  },

  setStatus: (status, errorMessage = null) => set({status, errorMessage}),

  setDuration: (duration) => set({duration}),

  setVolume: (volume) => {
    const clamped = Math.max(0, Math.min(1, volume));
    set({volume: clamped, isMuted: clamped === 0});
  },

  toggleMute: () => set((state) => ({isMuted: !state.isMuted})),

  toggleShuffle: () => set((state) => ({isShuffle: !state.isShuffle})),

  cycleRepeat: () =>
    set((state) => ({
      repeatMode:
        state.repeatMode === 'off'
          ? 'all'
          : state.repeatMode === 'all'
            ? 'one'
            : 'off',
    })),

  syncTrackLike: (trackId, isLiked) =>
    set((state) => ({
      currentTrack:
        state.currentTrack?.id === trackId
          ? {...state.currentTrack, is_liked: isLiked}
          : state.currentTrack,
      queue: state.queue.map((t) =>
        t.id === trackId ? {...t, is_liked: isLiked} : t,
      ),
    })),
}));
