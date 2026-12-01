import asyncio
from uuid import UUID

import httpx
from sqlalchemy import update

from app import models
from app.config import Settings
from app.main import create_app
from tests.conftest import BASE_URL, mutate, signup


async def wait_for_job(client, job_id):
    for _ in range(60):
        response = await client.get(f"/api/v1/admin/jobs/{job_id}")
        assert response.status_code == 200, response.text
        result = response.json()
        if result["status"] in {"completed", "failed"}:
            return result
        await asyncio.sleep(0.05)
    raise AssertionError("Catalog synchronization did not finish")


async def test_admin_permissions_and_demo_sync(client, app):
    _, user = await signup(client)
    assert (await client.get("/api/v1/admin/users")).status_code == 403
    assert (await mutate(client, "POST", "/admin/catalog/sync")).status_code == 403
    async with app.state.sessions.begin() as db:
        await db.execute(
            update(models.User).where(models.User.id == user.json()["id"]).values(role="admin")
        )
    assert (await client.get("/api/v1/admin/users")).status_code == 200
    before = (await client.get("/api/v1/admin/tracks")).json()["total"]
    hidden = await mutate(client, "PATCH", "/admin/tracks/1", json={"is_available": False})
    assert hidden.status_code == 200 and not hidden.json()["is_available"]
    assert (await client.get("/api/v1/tracks/1/stream")).status_code == 404

    response = await mutate(client, "POST", "/admin/catalog/sync")
    assert response.status_code == 202, response.text
    result = await wait_for_job(client, response.json()["id"])
    assert result["status"] == "completed" and result["processed_count"] == 16
    assert (await client.get("/api/v1/admin/tracks")).json()["total"] == before
    assert (await client.get("/api/v1/tracks/1")).status_code == 404
    assert (
        await mutate(client, "PATCH", "/admin/tracks/1", json={"is_available": True})
    ).status_code == 200


async def test_jamendo_integration_and_errors(database_url):
    license_path = "/licenses/by/4.0"
    foreign_id = "9876543210"
    provider_returns_error = False

    def upstream(request):
        assert request.url.host == "api.jamendo.com"
        assert request.url.path == "/v3.0/tracks/"
        assert request.url.params["client_id"] == "test-client-id"
        if provider_returns_error:
            return httpx.Response(429)
        valid = {
            "id": foreign_id,
            "artist_id": foreign_id,
            "duration": "90",
            "name": "Jamendo test fixture",
            "artist_name": "Test artist",
            "license_ccurl": f"http://creativecommons.org{license_path}/",
            "audio": "https://prod-1.storage.jamendo.com/fixture.mp3",
            "musicinfo": {"tags": {"genres": ["blues", "blues"]}},
        }
        result = [valid]
        if "id" not in request.url.params:
            result.extend(
                [
                    valid
                    | {"id": "9876543211", "audio": "https://jamendo.com.example.net/fixture.mp3"},
                    valid
                    | {"id": "9876543212", "license_ccurl": "https://example.net/licenses/by/4.0"},
                ]
            )
        return httpx.Response(200, json={"headers": {"status": "success"}, "results": result})

    config = Settings(
        database_url=database_url,
        origins=[BASE_URL],
        jamendo_client_id="test-client-id",
        jamendo_license_paths={license_path},
        jamendo_limit=10,
    )
    app = create_app(config, httpx.MockTransport(upstream))
    async with (
        app.router.lifespan_context(app),
        httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url=BASE_URL,
        ) as client,
    ):
        _, user = await signup(client)
        async with app.state.sessions.begin() as db:
            await db.execute(
                update(models.User).where(models.User.id == user.json()["id"]).values(role="admin")
            )
        sync = await mutate(client, "POST", "/admin/catalog/sync")
        job = await wait_for_job(client, sync.json()["id"])
        assert job["status"] == "completed" and job["processed_count"] == 1
        query = await client.get("/api/v1/tracks", params={"q": "Jamendo test fixture"})
        assert query.json()["total"] == 1
        track = query.json()["items"][0]
        assert track["source_url"] == f"https://www.jamendo.com/track/{foreign_id}"
        assert track["license_url"] == f"https://creativecommons.org{license_path}/"
        assert [genre["name"] for genre in track["genres"]] == ["blues"]
        stream = f"/api/v1/tracks/{track['id']}/stream"
        assert (await client.get(stream)).json()["stream_url"].endswith("fixture.mp3")
        provider_returns_error = True
        assert (await client.get(stream)).status_code == 502
        sync = await mutate(client, "POST", "/admin/catalog/sync")
        failed = await wait_for_job(client, sync.json()["id"])
        assert failed["status"] == "failed"
        assert "test-client-id" not in str(failed)
        async with app.state.sessions.begin() as db:
            # Remove fixture metadata to keep the dedicated database reusable.
            await db.delete(await db.get(models.Track, track["id"]))


async def test_running_jobs_recover_on_new_app_lifespan(client, app, database_url):
    from app.security import utcnow

    _, user = await signup(client)
    async with app.state.sessions.begin() as db:
        job = models.CatalogSyncJob(
            requested_by=user.json()["id"],
            status="running",
            started_at=utcnow(),
        )
        db.add(job)
        await db.flush()
        job_id = job.id
    assert isinstance(job_id, UUID)
    replacement = create_app(Settings(database_url=database_url))
    async with replacement.router.lifespan_context(replacement):
        async with replacement.state.sessions() as db:
            saved = await db.get(models.CatalogSyncJob, job_id)
            assert saved.status == "failed" and saved.finished_at is not None
