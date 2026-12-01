import {mkdir, writeFile} from 'node:fs/promises';
import {INITIAL_TRACKS} from '../src/mocks/data.ts';
import {getOrCreateMockAudioUrl} from '../src/mocks/audioSynth.ts';

const directory = new URL('../../backend/media/', import.meta.url);
await mkdir(directory, {recursive: true});
globalThis.window = globalThis;
const catalog = [];
for (const track of INITIAL_TRACKS) {
  const blobUrl = getOrCreateMockAudioUrl(track.id, track.genres[0]?.name ?? '');
  const samples = Buffer.from(await (await fetch(blobUrl)).arrayBuffer());
  URL.revokeObjectURL(blobUrl);
  const duration = Math.round(samples.readUInt32LE(40) / samples.readUInt32LE(28));
  await writeFile(new URL(track.id + '.wav', directory), samples);
  catalog.push({
    id: track.id,
    title: track.title,
    duration,
    artist: track.artist,
    album: track.album,
    cover: track.cover_url === track.album?.cover_url ? null : track.cover_url,
    genres: track.genres.map(genre => genre.name),
  });
}
await writeFile(new URL('catalog.json', directory), JSON.stringify(catalog, null, 2) + '\n');
