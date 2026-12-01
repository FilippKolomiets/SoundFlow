from sqlalchemy import case, delete, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert

from app import models as m
from app import schemas as s
from app.errors import ApiError, not_found
from app.repositories import (
    available_track,
    playlist_query,
    playlist_summary,
    playlist_view,
    track_views,
)
from app.security import utcnow

MAX_PLAYLIST_TRACKS = 1000


async def owned_playlist(db, playlist_id, user_id):
    playlist = await db.scalar(
        select(m.Playlist)
        .where(m.Playlist.id == playlist_id, m.Playlist.user_id == user_id)
        .with_for_update()
    )
    if playlist is None:
        raise not_found()
    return playlist


async def playlist_detail(db, playlist_id, user_id, summary=None):
    if summary is None:
        summary = await playlist_summary(db, playlist_id)
    entries = (
        await db.scalars(
            select(m.PlaylistTrack)
            .where(m.PlaylistTrack.playlist_id == playlist_id)
            .order_by(m.PlaylistTrack.position)
        )
    ).all()
    tracks = await track_views(db, [entry.track_id for entry in entries], user_id)
    return s.PlaylistDetail(
        **summary.model_dump(),
        tracks=[
            s.PlaylistTrack(
                track=tracks[item.track_id], position=item.position, added_at=item.added_at
            )
            for item in entries
            if item.track_id in tracks
        ],
    )


async def ordered_entries(db, playlist_id):
    return (
        await db.scalars(
            select(m.PlaylistTrack)
            .where(m.PlaylistTrack.playlist_id == playlist_id)
            .order_by(m.PlaylistTrack.position)
        )
    ).all()


async def assign_positions(db, playlist_id, track_ids, highest_position):
    if not track_ids:
        return
    query = update(m.PlaylistTrack).where(m.PlaylistTrack.playlist_id == playlist_id)
    # First move all rows above both the old and new ranges of positions.
    shift = max(highest_position + 1, len(track_ids))
    await db.execute(query.values(position=m.PlaylistTrack.position + shift))
    positions = {track_id: position for position, track_id in enumerate(track_ids)}
    await db.execute(query.values(position=case(positions, value=m.PlaylistTrack.track_id)))


def history_view(item, track):
    return s.ListeningHistory(
        id=item.id,
        track=track,
        track_id=item.track_id,
        started_at=item.started_at,
        ended_at=item.ended_at,
        listened_seconds=item.listened_seconds,
    )


async def create_playlist(db, payload, user_id):
    item = m.Playlist(user_id=user_id, **payload.model_dump())
    db.add(item)
    await db.flush()
    result = await playlist_summary(db, item.id)
    await db.commit()
    return result


async def get_playlist(db, id, user_id):
    condition = m.Playlist.is_public
    if user_id is not None:
        condition = or_(condition, m.Playlist.user_id == user_id)
    row = (await db.execute(playlist_query().where(m.Playlist.id == id, condition))).one_or_none()
    if row is None:
        raise not_found()
    return await playlist_detail(db, id, user_id, playlist_view(row))


async def edit_playlist(db, id, payload, user_id):
    item = await owned_playlist(db, id, user_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    await db.flush()
    await db.refresh(item)
    result = await playlist_summary(db, id)
    await db.commit()
    return result


async def delete_playlist(db, id, user_id):
    await db.delete(await owned_playlist(db, id, user_id))
    await db.commit()


async def add_track(db, id, track_id, user_id):
    item = await owned_playlist(db, id, user_id)
    if await db.get(m.PlaylistTrack, (id, track_id)):
        return
    await available_track(db, track_id)
    size, last = (
        await db.execute(
            select(func.count(), func.max(m.PlaylistTrack.position)).where(
                m.PlaylistTrack.playlist_id == id
            )
        )
    ).one()
    if size >= MAX_PLAYLIST_TRACKS:
        raise ApiError(409, "PLAYLIST_FULL", "Достигнут лимит треков в плейлисте")
    db.add(
        m.PlaylistTrack(playlist_id=id, track_id=track_id, position=0 if last is None else last + 1)
    )
    item.updated_at = utcnow()
    await db.commit()


async def remove_track(db, id, track_id, user_id):
    item = await owned_playlist(db, id, user_id)
    result = await db.execute(
        delete(m.PlaylistTrack).where(
            m.PlaylistTrack.playlist_id == id, m.PlaylistTrack.track_id == track_id
        )
    )
    if result.rowcount:
        entries = await ordered_entries(db, id)
        if entries:
            await assign_positions(
                db, id, [entry.track_id for entry in entries], entries[-1].position
            )
        item.updated_at = utcnow()
    await db.commit()


async def reorder(db, id, payload, user_id):
    item = await owned_playlist(db, id, user_id)
    entries = await ordered_entries(db, id)
    old_ids = [entry.track_id for entry in entries]
    ids = payload.track_ids
    if len(ids) != len(old_ids) or set(ids) != set(old_ids):
        raise ApiError(
            400, "INVALID_TRACK_ORDER", "Передайте все треки плейлиста ровно по одному разу"
        )
    if ids != old_ids:
        await assign_positions(db, id, ids, entries[-1].position)
        item.updated_at = utcnow()
    result = await playlist_detail(db, id, user_id)
    await db.commit()
    return result


async def update_history(db, session_id, payload, user_id):
    now = utcnow()
    end = payload.ended_at or now
    elapsed = (end - payload.started_at).total_seconds()
    if (
        elapsed < -5
        or (payload.ended_at is not None and elapsed < 0)
        or (end - now).total_seconds() > 5
        or payload.listened_seconds > elapsed + 5
    ):
        raise ApiError(
            400, "INVALID_LISTENING_TIME", "Время прослушивания выходит за допустимые границы"
        )
    track = await db.get(m.Track, payload.track_id)
    if track is None:
        raise not_found()
    if payload.listened_seconds > track.duration_seconds * 2 + 5:
        raise ApiError(400, "INVALID_LISTENING_TIME", "Проверьте длительность прослушивания")
    history = m.ListeningHistory
    statement = insert(history).values(id=session_id, user_id=user_id, **payload.model_dump())
    incoming = statement.excluded
    item = await db.scalar(
        statement.on_conflict_do_update(
            index_elements=[history.id],
            set_={
                "ended_at": func.greatest(history.ended_at, incoming.ended_at),
                "listened_seconds": func.greatest(
                    history.listened_seconds, incoming.listened_seconds
                ),
            },
            where=(history.user_id == user_id)
            & (history.track_id == incoming.track_id)
            & (history.started_at == incoming.started_at),
        ).returning(history)
    )
    if item is None:
        raise not_found()
    tracks = await track_views(db, [item.track_id], user_id)
    result = history_view(item, tracks[item.track_id])
    await db.commit()
    return result
