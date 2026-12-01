import os
from collections.abc import AsyncIterator
from pathlib import Path
from uuid import uuid4

import httpx
import pytest
from alembic.config import Config
from sqlalchemy.engine import make_url

from alembic import command
from app.config import Settings, settings
from app.main import create_app

BASE_URL = "http://localhost:3000"
DB_URL = os.environ.get("TEST_DATABASE_URL")


@pytest.fixture(scope="session")
def database_url():
    if not DB_URL:
        pytest.fail("Set TEST_DATABASE_URL to a dedicated PostgreSQL database ending in _test")
    url = make_url(DB_URL)
    if url.drivername != "postgresql+asyncpg" or not (url.database or "").endswith("_test"):
        pytest.fail("Tests require an isolated PostgreSQL database ending in _test")
    old_url = os.environ.get("SF_DATABASE_URL")
    os.environ["SF_DATABASE_URL"] = DB_URL
    settings.cache_clear()
    try:
        alembic = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
        command.upgrade(alembic, "head")
        command.check(alembic)
        yield DB_URL
    finally:
        if old_url is None:
            os.environ.pop("SF_DATABASE_URL", None)
        else:
            os.environ["SF_DATABASE_URL"] = old_url
        settings.cache_clear()


@pytest.fixture
async def app(database_url):
    config = Settings(database_url=database_url, origins=[BASE_URL])
    application = create_app(config)
    async with application.router.lifespan_context(application):
        yield application


@pytest.fixture
async def client_factory(app):
    clients = []

    def make():
        client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app, client=("127.0.0.1", 5000)),
            base_url=BASE_URL,
        )
        clients.append(client)
        return client

    yield make
    for client in clients:
        await client.aclose()


@pytest.fixture
async def client(client_factory) -> AsyncIterator[httpx.AsyncClient]:
    yield client_factory()


async def csrf_header(client):
    response = await client.get("/api/v1/auth/csrf")
    assert response.status_code == 200, response.text
    return {"X-CSRF-Token": response.json()["csrf_token"], "Origin": BASE_URL}


async def mutate(client, method, path, **kwargs):
    return await client.request(
        method, f"/api/v1{path}", headers=await csrf_header(client), **kwargs
    )


async def signup(client):
    payload = {
        "username": "Слушатель",
        "email": f"listener-{uuid4().hex}@example.com",
        "password": "subject-verb-object-589",
    }
    response = await mutate(client, "POST", "/auth/register", json=payload)
    assert response.status_code == 201, response.text
    return payload, response
