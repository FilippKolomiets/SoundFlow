import {createContext, useContext, useState, type ReactNode} from 'react';
import {AddToPlaylistModal} from '@/src/features/playlists/AddToPlaylistModal';
import type {Track} from '@/src/shared/types/api';

interface PlaylistModalContextValue {
  openAddToPlaylist: (track: Track) => void;
}

const PlaylistModalContext = createContext<PlaylistModalContextValue>({
  openAddToPlaylist: () => {},
});

export function PlaylistModalProvider({children}: {children: ReactNode}) {
  const [selectedTrack, setSelectedTrack] = useState<Track | null>(null);

  return (
    <PlaylistModalContext.Provider value={{openAddToPlaylist: setSelectedTrack}}>
      {children}
      <AddToPlaylistModal track={selectedTrack} onClose={() => setSelectedTrack(null)} />
    </PlaylistModalContext.Provider>
  );
}

export function usePlaylistModal() {
  return useContext(PlaylistModalContext);
}
