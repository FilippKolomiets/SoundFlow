import asyncio
import logging

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert

from app import models as m
from app.errors import ApiError
from app.security import utcnow

logger = logging.getLogger("soundflow.jobs")


async def upsert_id(db, model, indexes, values):
    statement = insert(model).values(**values)
    changes = {key: value for key, value in values.items() if key not in indexes}
    if not changes:
        changes = {indexes[0]: values[indexes[0]]}
    return await db.scalar(
        statement.on_conflict_do_update(
            index_elements=indexes,
            set_=changes,
        ).returning(model.id)
    )


async def synchronize(db, provider, catalog):
    artists = {}
    albums = {}
    genres = {}
    for item in catalog:
        if item.artist_id not in artists:
            artists[item.artist_id] = await upsert_id(
                db,
                m.Artist,
                ["provider", "provider_artist_id"],
                dict(
                    provider=provider,
                    provider_artist_id=item.artist_id,
                    name=item.artist_name,
                    image_url=item.artist_image,
                ),
            )
        artist_id = artists[item.artist_id]
        if item.album_id and item.album_id not in albums:
            albums[item.album_id] = await upsert_id(
                db,
                m.Album,
                ["provider", "provider_album_id"],
                dict(
                    provider=provider,
                    provider_album_id=item.album_id,
                    artist_id=artist_id,
                    title=item.album_title,
                    cover_url=item.album_cover,
                    release_date=item.album_date,
                ),
            )
        track_id = await upsert_id(
            db,
            m.Track,
            ["provider", "provider_track_id"],
            dict(
                provider=provider,
                provider_track_id=item.id,
                artist_id=artist_id,
                album_id=albums.get(item.album_id),
                title=item.title,
                duration_seconds=item.duration,
                cover_url=item.cover,
                license_url=item.license,
            ),
        )
        genre_ids = []
        for name in item.genres:
            if name not in genres:
                genres[name] = await upsert_id(db, m.Genre, ["name"], {"name": name})
            genre_ids.append(genres[name])
        await db.execute(
            delete(m.TrackGenre).where(
                m.TrackGenre.track_id == track_id, m.TrackGenre.genre_id.not_in(genre_ids)
            )
        )
        if genre_ids:
            await db.execute(
                insert(m.TrackGenre)
                .values([{"track_id": track_id, "genre_id": genre_id} for genre_id in genre_ids])
                .on_conflict_do_nothing()
            )


async def recover_jobs(sessions):
    async with sessions.begin() as db:
        await db.execute(
            update(m.CatalogSyncJob)
            .where(m.CatalogSyncJob.status == "running")
            .values(status="failed", finished_at=utcnow(), error_message="Синхронизация прервана")
        )


async def run_next_job(sessions, provider):
    async with sessions.begin() as db:
        job = await db.scalar(
            select(m.CatalogSyncJob)
            .where(m.CatalogSyncJob.status == "pending")
            .order_by(m.CatalogSyncJob.created_at)
            .limit(1)
            .with_for_update(skip_locked=True)
        )
        if job is None:
            return False
        job.status = "running"
        job.started_at = utcnow()
        job_id = job.id
    logger.info("catalog_start", extra={"job_id": str(job_id)})
    try:
        catalog = await provider.catalog()
        async with sessions.begin() as db:
            await synchronize(db, provider.name, catalog)
            job = await db.get(m.CatalogSyncJob, job_id)
            job.status = "completed"
            job.processed_count = len(catalog)
            job.finished_at = utcnow()
    except Exception as error:
        logger.error("catalog_failed", extra={"job_id": str(job_id), "kind": type(error).__name__})
        message = error.message if isinstance(error, ApiError) else "Ошибка синхронизации каталога"
        async with sessions.begin() as db:
            job = await db.get(m.CatalogSyncJob, job_id)
            job.status = "failed"
            job.finished_at = utcnow()
            job.error_message = message
    else:
        logger.info("catalog_completed", extra={"job_id": str(job_id), "count": len(catalog)})
    return True


async def run_worker(sessions, provider, wake):
    while True:
        try:
            if await run_next_job(sessions, provider):
                continue
        except Exception as error:
            logger.error("worker_failed", extra={"kind": type(error).__name__})
            await asyncio.sleep(2)
            await recover_jobs_with_retry(sessions)
        try:
            await asyncio.wait_for(wake.wait(), timeout=2)
        except TimeoutError:
            pass
        wake.clear()


async def recover_jobs_with_retry(sessions):
    while True:
        try:
            await recover_jobs(sessions)
            return
        except Exception as error:
            logger.error("worker_recovery_failed", extra={"kind": type(error).__name__})
            await asyncio.sleep(2)
