import {Link} from 'react-router-dom';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import type {Album, Artist} from '@/src/shared/types/api';

export function AlbumCard({album}: {album: Album}) {
  const year = album.release_date ? new Date(album.release_date).getFullYear() : null;

  return (
    <Link
      to={`/albums/${album.id}`}
      className="group block rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--sf-text-secondary)]/40"
    >
      <ArtworkCover
        src={album.cover_url}
        alt={album.title}
        seed={String(album.id)}
        className="w-full aspect-square mb-3"
        rounded="md"
      />
      <h3 className="text-sm font-semibold text-[var(--sf-text)] truncate group-hover:underline">
        {album.title}
      </h3>
      <p className="text-xs text-[var(--sf-text-secondary)] truncate mt-0.5">
        {album.artist.name}
        {year ? ` · ${year}` : ''}
      </p>
    </Link>
  );
}

export function ArtistCard({artist}: {artist: Artist}) {
  return (
    <Link
      to={`/artists/${artist.id}`}
      className="group flex items-center gap-3.5 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--sf-text-secondary)]/40"
    >
      <ArtworkCover
        src={artist.image_url}
        alt={artist.name}
        seed={String(artist.id)}
        className="w-14 h-14"
        rounded="full"
      />
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-[var(--sf-text)] truncate group-hover:underline">
          {artist.name}
        </h3>
        <p className="text-xs text-[var(--sf-text-secondary)] mt-0.5">Исполнитель</p>
      </div>
    </Link>
  );
}
