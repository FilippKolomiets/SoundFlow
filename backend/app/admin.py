from uuid import UUID, uuid4

from fastapi import APIRouter, Request
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app import models as m
from app import schemas as s
from app.catalog import ID, Limit, Page
from app.db import DB
from app.errors import ApiError, not_found
from app.repositories import (
    page_rows,
    page_view,
    track_view,
    track_view_by_id,
    tracks_query,
    user_view,
    users_query,
)
from app.security import Admin

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users")
async def users(admin: Admin, db: DB, page: Page = 1, limit: Limit = 20) -> s.Paginated[s.User]:
    rows, total = await page_rows(db, users_query().order_by(m.User.id), page, limit)
    return page_view([user_view(row) for row in rows], total, page, limit)


@router.get("/tracks")
async def tracks(admin: Admin, db: DB, page: Page = 1, limit: Limit = 20) -> s.Paginated[s.Track]:
    rows, total = await page_rows(db, tracks_query(admin.id).order_by(m.Track.id), page, limit)
    return page_view([track_view(row) for row in rows], total, page, limit)


@router.patch("/tracks/{id}")
async def update_track(id: ID, payload: s.Availability, admin: Admin, db: DB) -> s.Track:
    track = await db.get(m.Track, id)
    if track is None:
        raise not_found()
    track.is_available = payload.is_available
    view = await track_view_by_id(db, id, admin.id, admin=True)
    await db.commit()
    return view


@router.post("/catalog/sync", status_code=202)
async def sync(request: Request, admin: Admin, db: DB) -> s.SyncJob:
    job = await db.scalar(
        insert(m.CatalogSyncJob)
        .values(id=uuid4(), requested_by=admin.id)
        .on_conflict_do_nothing()
        .returning(m.CatalogSyncJob)
    )
    if job is None:
        raise ApiError(409, "SYNC_ALREADY_ACTIVE", "Синхронизация уже выполняется")
    result = s.SyncJob.model_validate(job)
    await db.commit()
    request.app.state.wake_worker.set()
    return result


@router.get("/jobs")
async def jobs(admin: Admin, db: DB, page: Page = 1, limit: Limit = 20) -> s.Paginated[s.SyncJob]:
    query = select(m.CatalogSyncJob).order_by(
        m.CatalogSyncJob.created_at.desc(), m.CatalogSyncJob.id
    )
    rows, total = await page_rows(db, query, page, limit)
    return page_view([s.SyncJob.model_validate(row[0]) for row in rows], total, page, limit)


@router.get("/jobs/{id}")
async def job(id: UUID, admin: Admin, db: DB) -> s.SyncJob:
    item = await db.get(m.CatalogSyncJob, id)
    if item is None:
        raise not_found()
    return s.SyncJob.model_validate(item)
