from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Query, Request
from fastapi import Path as PathParam
from fastapi.responses import FileResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import joinedload

from app import models as m
from app import schemas as s
from app.db import DB
from app.errors import not_found
from app.repositories import (
    available_track,
    page_rows,
    page_view,
    search_pattern,
    track_view,
    track_view_by_id,
    tracks_query,
)
from app.security import API, OptionalUser

router = APIRouter(tags=["catalog"])
Page = Annotated[int, Query(ge=1, le=1_000_000)]
Limit = Annotated[int, Query(ge=1, le=100)]
Search = Annotated[str | None, Query(max_length=150)]
ID = Annotated[int, PathParam(ge=1, le=s.MAX_ID)]


@router.get("/tracks")
async def tracks(
    db: DB,
    user: OptionalUser,
    q: Search = None,
    genre_id: s.EntityID | None = None,
    artist_id: s.EntityID | None = None,
    album_id: s.EntityID | None = None,
    page: Page = 1,
    limit: Limit = 20,
    sort: s.Sort = "popular",
) -> s.Paginated[s.Track]:
    query = tracks_query(user.id if user else None).where(m.Track.is_available)
    if q and q.strip():
        pattern = search_pattern(q.strip())
        query = (
            query.join(m.Track.artist)
            .outerjoin(m.Track.album)
            .where(
                or_(
                    m.Track.title.collate("pg_c_utf8").ilike(pattern),
                    m.Artist.name.collate("pg_c_utf8").ilike(pattern),
                    m.Album.title.collate("pg_c_utf8").ilike(pattern),
                    m.Track.genres.any(m.Genre.name.collate("pg_c_utf8").ilike(pattern)),
                )
            )
        )
    if genre_id is not None:
        query = query.where(m.Track.genres.any(m.Genre.id == genre_id))
    if artist_id is not None:
        query = query.where(m.Track.artist_id == artist_id)
    if album_id is not None:
        query = query.where(m.Track.album_id == album_id)

    ordering = {
        "newest": m.Track.created_at.desc(),
        "title_asc": func.lower(m.Track.title.collate("pg_c_utf8")).asc(),
        "title_desc": func.lower(m.Track.title.collate("pg_c_utf8")).desc(),
    }
    if sort == "popular":
        plays = (
            select(m.ListeningHistory.track_id, func.count().label("play_count"))
            .group_by(m.ListeningHistory.track_id)
            .subquery()
        )
        query = query.outerjoin(plays, plays.c.track_id == m.Track.id)
        order_by = func.coalesce(plays.c.play_count, 0).desc()
    else:
        order_by = ordering[sort]
    rows, total = await page_rows(db, query.order_by(order_by, m.Track.id), page, limit)
    return page_view([track_view(row) for row in rows], total, page, limit)


@router.get("/tracks/{id}")
async def track(id: ID, db: DB, user: OptionalUser) -> s.Track:
    return await track_view_by_id(db, id, user.id if user else None)


@router.get("/tracks/{id}/stream")
async def stream(id: ID, db: DB, request: Request) -> s.StreamResponse:
    track = await available_track(db, id)
    if track.provider == "demo":
        url = f"{API}/tracks/{track.id}/audio"
    elif track.provider == "jamendo":
        url = await request.app.state.jamendo.stream(track.provider_track_id)
    else:
        raise not_found()
    return s.StreamResponse(track_id=id, stream_url=url, expires_at=None)


@router.get(
    "/tracks/{id}/audio",
    response_class=FileResponse,
    responses={
        200: {
            "description": "Local demo audio",
            "content": {"audio/wav": {"schema": {"type": "string", "format": "binary"}}},
        },
        206: {
            "description": "Requested byte range",
            "content": {"audio/wav": {"schema": {"type": "string", "format": "binary"}}},
        },
        416: {"description": "Requested range is outside the file"},
    },
)
async def audio(id: ID, db: DB, request: Request):
    track = await available_track(db, id)
    if (
        track.provider != "demo"
        or not track.provider_track_id.isascii()
        or (not track.provider_track_id.isdecimal())
    ):
        raise not_found()
    filename: Path = request.app.state.config.demo_audio_dir / f"{track.provider_track_id}.wav"
    if not filename.is_file():
        raise not_found()
    return FileResponse(filename, media_type="audio/wav")


@router.get("/genres")
async def genres(db: DB) -> list[s.Genre]:
    rows = await db.scalars(select(m.Genre).order_by(m.Genre.name, m.Genre.id))
    return [s.Genre.model_validate(item) for item in rows]


@router.get("/artists")
async def artists(
    db: DB, q: Search = None, page: Page = 1, limit: Limit = 20
) -> s.Paginated[s.Artist]:
    query = select(m.Artist).order_by(m.Artist.name, m.Artist.id)
    if q and q.strip():
        query = query.where(m.Artist.name.collate("pg_c_utf8").ilike(search_pattern(q.strip())))
    rows, total = await page_rows(db, query, page, limit)
    return page_view([s.Artist.model_validate(row[0]) for row in rows], total, page, limit)


@router.get("/artists/{id}")
async def artist(id: ID, db: DB) -> s.Artist:
    item = await db.get(m.Artist, id)
    if item is None:
        raise not_found()
    return s.Artist.model_validate(item)


@router.get("/albums")
async def albums(
    db: DB,
    q: Search = None,
    artist_id: s.EntityID | None = None,
    page: Page = 1,
    limit: Limit = 20,
) -> s.Paginated[s.Album]:
    query = select(m.Album).options(joinedload(m.Album.artist)).order_by(m.Album.title, m.Album.id)
    if q and q.strip():
        query = query.where(m.Album.title.collate("pg_c_utf8").ilike(search_pattern(q.strip())))
    if artist_id is not None:
        query = query.where(m.Album.artist_id == artist_id)
    rows, total = await page_rows(db, query, page, limit)
    return page_view([s.Album.model_validate(row[0]) for row in rows], total, page, limit)


@router.get("/albums/{id}")
async def album(id: ID, db: DB) -> s.Album:
    item = await db.scalar(
        select(m.Album).where(m.Album.id == id).options(joinedload(m.Album.artist))
    )
    if item is None:
        raise not_found()
    return s.Album.model_validate(item)
