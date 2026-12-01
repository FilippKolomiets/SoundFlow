from typing import Literal
from uuid import UUID

from fastapi import APIRouter
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from app import collections
from app import models as m
from app import schemas as s
from app.catalog import ID, Limit, Page
from app.db import DB
from app.errors import unauthorized
from app.repositories import (
    available_track,
    page_rows,
    page_view,
    playlist_query,
    playlist_view,
    track_view,
    track_views,
    tracks_query,
)
from app.security import CurrentUser, OptionalUser

router = APIRouter(tags=["library"])


@router.get("/users/me/likes")
async def likes(
    user: CurrentUser, db: DB, page: Page = 1, limit: Limit = 20
) -> s.Paginated[s.Track]:
    query = (
        tracks_query(user.id)
        .join(m.TrackLike, m.TrackLike.track_id == m.Track.id)
        .where(m.TrackLike.user_id == user.id)
        .order_by(m.TrackLike.created_at.desc(), m.Track.id)
    )
    rows, total = await page_rows(db, query, page, limit)
    return page_view([track_view(row) for row in rows], total, page, limit)


@router.put("/tracks/{id}/like")
async def like(id: ID, user: CurrentUser, db: DB) -> s.LikeToggle:
    await available_track(db, id)
    await db.execute(
        insert(m.TrackLike).values(user_id=user.id, track_id=id).on_conflict_do_nothing()
    )
    await db.commit()
    return s.LikeToggle(track_id=id, is_liked=True)


@router.delete("/tracks/{id}/like")
async def unlike(id: ID, user: CurrentUser, db: DB) -> s.LikeToggle:
    await db.execute(
        delete(m.TrackLike).where(m.TrackLike.user_id == user.id, m.TrackLike.track_id == id)
    )
    await db.commit()
    return s.LikeToggle(track_id=id, is_liked=False)


@router.get("/playlists", tags=["playlists"])
async def playlists(
    db: DB,
    user: OptionalUser,
    scope: Literal["mine", "public"] = "mine",
    page: Page = 1,
    limit: Limit = 20,
) -> s.Paginated[s.Playlist]:
    query = playlist_query().order_by(m.Playlist.updated_at.desc(), m.Playlist.id)
    if scope == "mine":
        if user is None:
            raise unauthorized()
        query = query.where(m.Playlist.user_id == user.id)
    else:
        query = query.where(m.Playlist.is_public)
    rows, total = await page_rows(db, query, page, limit)
    return page_view([playlist_view(row) for row in rows], total, page, limit)


@router.post("/playlists", status_code=201, tags=["playlists"])
async def create_playlist(payload: s.PlaylistCreate, user: CurrentUser, db: DB) -> s.Playlist:
    return await collections.create_playlist(db, payload, user.id)


@router.get("/playlists/{id}", tags=["playlists"])
async def get_playlist(id: ID, user: OptionalUser, db: DB) -> s.PlaylistDetail:
    return await collections.get_playlist(db, id, user.id if user else None)


@router.patch("/playlists/{id}", tags=["playlists"])
async def edit_playlist(id: ID, payload: s.PlaylistUpdate, user: CurrentUser, db: DB) -> s.Playlist:
    return await collections.edit_playlist(db, id, payload, user.id)


@router.delete("/playlists/{id}", status_code=204, tags=["playlists"])
async def delete_playlist(id: ID, user: CurrentUser, db: DB):
    await collections.delete_playlist(db, id, user.id)


@router.put("/playlists/{id}/tracks/{track_id}", status_code=204, tags=["playlists"])
async def add_track(id: ID, track_id: ID, user: CurrentUser, db: DB):
    await collections.add_track(db, id, track_id, user.id)


@router.delete("/playlists/{id}/tracks/{track_id}", status_code=204, tags=["playlists"])
async def remove_track(id: ID, track_id: ID, user: CurrentUser, db: DB):
    await collections.remove_track(db, id, track_id, user.id)


@router.patch("/playlists/{id}/tracks/reorder", tags=["playlists"])
async def reorder(id: ID, payload: s.Reorder, user: CurrentUser, db: DB) -> s.PlaylistDetail:
    return await collections.reorder(db, id, payload, user.id)


@router.get("/users/me/history")
async def history(
    user: CurrentUser, db: DB, page: Page = 1, limit: Limit = 20
) -> s.Paginated[s.ListeningHistory]:
    query = (
        select(m.ListeningHistory)
        .where(m.ListeningHistory.user_id == user.id)
        .order_by(
            m.ListeningHistory.started_at.desc(),
            m.ListeningHistory.id,
        )
    )
    rows, total = await page_rows(db, query, page, limit)
    items = [row[0] for row in rows]
    tracks = await track_views(db, [item.track_id for item in items], user.id)
    return page_view(
        [collections.history_view(item, tracks[item.track_id]) for item in items],
        total,
        page,
        limit,
    )


@router.put("/users/me/history/{session_id}")
async def update_history(
    session_id: UUID, payload: s.HistoryUpdate, user: CurrentUser, db: DB
) -> s.ListeningHistory:
    return await collections.update_history(db, session_id, payload, user.id)
