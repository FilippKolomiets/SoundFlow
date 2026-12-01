import {beforeEach, describe, expect, it} from 'vitest';
import {usePlayerStore} from '@/src/stores/playerStore';
import {INITIAL_TRACKS} from '@/src/mocks/data';

const trackA = INITIAL_TRACKS[0]!;
const trackB = INITIAL_TRACKS[1]!;
const trackC = INITIAL_TRACKS[2]!;

describe('playerStore', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentTrack: null,
      queue: [],
      currentIndex: -1,
      status: 'idle',
      errorMessage: null,
      volume: 0.8,
      isMuted: false,
      isShuffle: false,
      repeatMode: 'off',
      duration: 0,
      playNonce: 0,
    });
  });

  it('plays a track and builds queue context', () => {
    usePlayerStore.getState().playTrack(trackB, [trackA, trackB, trackC]);
    const state = usePlayerStore.getState();
    expect(state.currentTrack?.id).toBe(trackB.id);
    expect(state.currentIndex).toBe(1);
    expect(state.queue).toHaveLength(3);
    expect(state.status).toBe('loading');
  });

  it('inserts a track right after current track with addNextInQueue', () => {
    usePlayerStore.getState().playTrack(trackA, [trackA, trackC]);
    usePlayerStore.getState().addNextInQueue(trackB);
    const ids = usePlayerStore.getState().queue.map((t) => t.id);
    expect(ids).toEqual([trackA.id, trackB.id, trackC.id]);
  });

  it('cycles repeat modes and handles auto-advance at queue end', () => {
    usePlayerStore.getState().playTrack(trackB, [trackA, trackB]);
    expect(usePlayerStore.getState().nextTrack(true)).toBe(false);
    expect(usePlayerStore.getState().status).toBe('ended');

    usePlayerStore.getState().cycleRepeat(); // off -> all
    expect(usePlayerStore.getState().repeatMode).toBe('all');
    expect(usePlayerStore.getState().nextTrack(true)).toBe(true);
    expect(usePlayerStore.getState().currentTrack?.id).toBe(trackA.id);

    usePlayerStore.getState().cycleRepeat(); // all -> one
    expect(usePlayerStore.getState().repeatMode).toBe('one');
  });

  it('syncs favorite status on currentTrack and queue items', () => {
    usePlayerStore.getState().playTrack(trackA, [trackA, trackB]);
    usePlayerStore.getState().syncTrackLike(trackA.id, true);
    const state = usePlayerStore.getState();
    expect(state.currentTrack?.is_liked).toBe(true);
    expect(state.queue[0]?.is_liked).toBe(true);
  });
});
