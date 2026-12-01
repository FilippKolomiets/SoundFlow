from sqlalchemy import func, literal, select
from sqlalchemy.orm import joinedload, selectinload

from app import models as m
from app import schemas as s
from app.errors import not_found


def related_count(model, foreign_key, parent_id):
    return (
        select(func.count())
        .select_from(model)
        .where(foreign_key == parent_id)
        .correlate_except(model)
        .scalar_subquery()
    )


def users_query():
    return select(
        m.User,
        related_count(m.Playlist, m.Playlist.user_id, m.User.id).label("playlists_count"),
        related_count(m.TrackLike, m.TrackLike.user_id, m.User.id).label("likes_count"),
    )


def user_view(row):
    user, playlists, likes = row
    return s.User(
        id=user.id,
        username=user.username,
        email=user.email,
        role=user.role,
        created_at=user.created_at,
        playlists_count=playlists,
        likes_count=likes,
    )


async def user_profile(db, user_id):
    return user_view((await db.execute(users_query().where(m.User.id == user_id))).one())


def tracks_query(user_id):
    liked = (
        select(m.TrackLike.user_id)
        .where(m.TrackLike.track_id == m.Track.id, m.TrackLike.user_id == user_id)
        .correlate(m.Track)
        .exists()
        if user_id is not None
        else literal(False)
    )
    return select(m.Track, liked.label("is_liked")).options(
        joinedload(m.Track.artist),
        joinedload(m.Track.album).joinedload(m.Album.artist),
        selectinload(m.Track.genres),
    )


def track_view(row):
    track, liked = row
    return s.Track(
        id=track.id,
        title=track.title,
        artist=s.Artist.model_validate(track.artist),
        album=s.Album.model_validate(track.album) if track.album else None,
        cover_url=track.cover_url or (track.album.cover_url if track.album else None),
        duration_seconds=track.duration_seconds,
        genres=[s.Genre.model_validate(genre) for genre in track.genres],
        provider=track.provider,
        license_url=track.license_url,
        is_available=track.is_available,
        is_liked=liked,
        source_url=(
            f"https://www.jamendo.com/track/{track.provider_track_id}"
            if track.provider == "jamendo"
            else None
        ),
    )


async def track_views(db, ids, user_id):
    if not ids:
        return {}
    rows = (await db.execute(tracks_query(user_id).where(m.Track.id.in_(ids)))).all()
    return {row[0].id: track_view(row) for row in rows}


async def track_view_by_id(db, track_id, user_id, *, admin=False):
    query = tracks_query(user_id).where(m.Track.id == track_id)
    if not admin:
        query = query.where(m.Track.is_available)
    row = (await db.execute(query)).one_or_none()
    if row is None:
        raise not_found()
    return track_view(row)


async def available_track(db, track_id):
    track = await db.scalar(select(m.Track).where(m.Track.id == track_id, m.Track.is_available))
    if track is None:
        raise not_found()
    return track


def playlist_query():
    return select(
        m.Playlist,
        related_count(m.PlaylistTrack, m.PlaylistTrack.playlist_id, m.Playlist.id).label(
            "tracks_count"
        ),
    )


def playlist_view(row):
    item, count = row
    return s.Playlist(
        id=item.id,
        user_id=item.user_id,
        name=item.name,
        description=item.description,
        is_public=item.is_public,
        tracks_count=count,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


async def playlist_summary(db, playlist_id):
    row = (await db.execute(playlist_query().where(m.Playlist.id == playlist_id))).one()
    return playlist_view(row)


async def page_rows(db, query, page, limit):
    total = await db.scalar(select(func.count()).select_from(query.order_by(None).subquery()))
    rows = (await db.execute(query.limit(limit).offset((page - 1) * limit))).all()
    return rows, total


def page_view(items, total, page, limit):
    return s.Paginated(
        items=items, total=total, page=page, limit=limit, total_pages=(total + limit - 1) // limit
    )


def search_pattern(value):
    return "%" + value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
