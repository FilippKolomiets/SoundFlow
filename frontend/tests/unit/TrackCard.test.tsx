import '@testing-library/jest-dom/vitest';
import {describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {TrackCard} from '@/src/entities/track/TrackCard';
import {INITIAL_TRACKS} from '@/src/mocks/data';
import {usePlayerStore} from '@/src/stores/playerStore';

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TrackCard component', () => {
  it('renders track info and starts playback on play button click', () => {
    const track = INITIAL_TRACKS[0]!;
    const onAddToPlaylist = vi.fn();

    renderWithProviders(
      <TrackCard track={track} onAddToPlaylist={onAddToPlaylist} />,
    );

    expect(screen.getByText(track.title)).toBeInTheDocument();
    expect(screen.getByText(track.artist.name)).toBeInTheDocument();

    const playBtn = screen.getByRole('button', {
      name: `Воспроизвести ${track.title}`,
    });
    fireEvent.click(playBtn);

    expect(usePlayerStore.getState().currentTrack?.id).toBe(track.id);
  });

  it('opens context menu and triggers Add to Playlist callback', () => {
    const track = INITIAL_TRACKS[0]!;
    const onAddToPlaylist = vi.fn();

    renderWithProviders(
      <TrackCard track={track} onAddToPlaylist={onAddToPlaylist} />,
    );

    fireEvent.click(
      screen.getByRole('button', {name: `Действия для ${track.title}`}),
    );
    fireEvent.click(screen.getByRole('menuitem', {name: 'Добавить в плейлист'}));

    expect(onAddToPlaylist).toHaveBeenCalledWith(track);
  });
});
