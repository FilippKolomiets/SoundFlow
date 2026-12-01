import {describe, expect, it} from 'vitest';
import {adminApi, authApi, catalogApi, libraryApi, playlistsApi} from '@/src/shared/api/endpoints';
import {ApiError} from '@/src/shared/api/errors';

describe('SoundFlow API client & Shared API Contract v1.0', () => {
  it('fetches CSRF, authenticates, toggles likes, and manages playlists', async () => {
    const csrf = await authApi.getCsrf();
    expect(csrf.csrf_token).toBeTruthy();

    const user = await authApi.login({
      email: 'listener@soundflow.app',
      password: 'SoundFlow123!',
    });
    expect(user.email).toBe('listener@soundflow.app');
    expect(user.role).toBe('user');
    expect(typeof user.id).toBe('number');

    const likeRes = await libraryApi.likeTrack(2);
    expect(likeRes.track_id).toBe(2);
    expect(likeRes.is_liked).toBe(true);

    const likes = await libraryApi.getLikes();
    expect(likes.items.some((t) => t.id === 2)).toBe(true);

    const created = await playlistsApi.create({
      name: 'Тестовый плейлист',
      description: 'Описание',
      is_public: false,
    });
    expect(created.name).toBe('Тестовый плейлист');
    expect(typeof created.id).toBe('number');

    await expect(playlistsApi.addTrack(created.id, 1)).resolves.toBeUndefined();

    const detail = await playlistsApi.getById(created.id);
    expect(detail.tracks).toHaveLength(1);
    expect(detail.tracks[0]?.track.id).toBe(1);

    const stream = await catalogApi.getTrackStream(1);
    expect(stream.track_id).toBe(1);
    expect(stream.stream_url).toBeTruthy();

    await authApi.logout();
  });

  it('rejects non-admin access to admin endpoints with ApiError 403', async () => {
    await authApi.login({
      email: 'listener@soundflow.app',
      password: 'SoundFlow123!',
    });

    await expect(catalogApi.getTracks({page: 1, limit: 5})).resolves.toBeDefined();

    try {
      await adminApi.getUsers();
      expect.unreachable('Expected 403 ApiError');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(403);
      expect((err as ApiError).code).toBe('FORBIDDEN');
    }

    await authApi.logout();
  });
});
