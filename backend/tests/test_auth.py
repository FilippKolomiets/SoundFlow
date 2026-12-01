from datetime import timedelta

from sqlalchemy import select

from app import models
from app.security import ACCESS, API, AUTH, REFRESH, digest, utcnow
from tests.conftest import BASE_URL, csrf_header, mutate, signup


async def test_authentication_and_profile(client, app):
    assert (await client.get("/api/v1/users/me")).status_code == 401
    payload, response = await signup(client)
    assert response.json()["role"] == "user"
    assert "password" not in response.json()
    cookies = response.headers.get_list("set-cookie")
    assert any("HttpOnly" in cookie and "Path=/api/v1;" in cookie for cookie in cookies)
    async with app.state.sessions() as db:
        user = await db.scalar(select(models.User).where(models.User.email == payload["email"]))
        assert user.password_hash.startswith("$argon2id$")
        assert user.password_hash != payload["password"]
    duplicate = await mutate(
        client, "POST", "/auth/register", json=payload | {"email": payload["email"].upper()}
    )
    assert duplicate.status_code == 409
    updated = await mutate(client, "PATCH", "/users/me", json={"username": "Новое имя"})
    assert updated.json()["username"] == "Новое имя"
    assert (await client.get("/api/v1/users/me")).json() == updated.json()
    assert (await mutate(client, "POST", "/auth/logout")).status_code == 204
    assert (await client.get("/api/v1/users/me")).status_code == 401
    login = {"email": payload["email"], "password": payload["password"]}
    bad = await mutate(client, "POST", "/auth/login", json=login | {"password": "wrong"})
    assert bad.status_code == 401 and bad.json()["error"]["code"] == "INVALID_CREDENTIALS"
    assert (await mutate(client, "POST", "/auth/login", json=login)).status_code == 200


async def test_csrf_origin_input_size_and_validation(client):
    payload = {"username": "test", "email": "visitor@example.com", "password": "something-long"}
    missing = await client.post("/api/v1/auth/register", json=payload)
    assert missing.status_code == 403
    assert missing.json()["request_id"] == missing.headers["x-request-id"]
    headers = await csrf_header(client)
    rejected = await client.post(
        "/api/v1/auth/register", json=payload, headers=headers | {"Origin": "https://example.net"}
    )
    assert rejected.status_code == 403 and "access-control-allow-origin" not in rejected.headers
    wrong = await client.post(
        "/api/v1/auth/register", json=payload, headers=headers | {"X-CSRF-Token": "invalid"}
    )
    assert wrong.status_code == 403
    invalid = await client.post(
        "/api/v1/auth/register", json=payload | {"role": "admin"}, headers=headers
    )
    assert invalid.status_code == 422
    assert invalid.json()["error"]["details"] == [
        {"field": "role", "message": "Некорректное значение"}
    ]
    large = await client.post("/api/v1/auth/register", content=b"a" * 65537, headers=headers)
    assert large.status_code == 413


async def test_session_rotation_and_reuse(client, client_factory, app, monkeypatch):
    _, response = await signup(client)
    original_refresh = client.cookies.get(REFRESH)
    original_csrf = await csrf_header(client)
    original_access = client.cookies.get(ACCESS)
    async with app.state.sessions() as db:
        saved = await db.scalar(
            select(models.RefreshToken).where(models.RefreshToken.user_id == response.json()["id"])
        )
        assert saved.token_hash == digest(original_refresh)
    client.cookies.delete(ACCESS, path=API)
    assert (await client.get("/api/v1/users/me")).status_code == 401
    assert (await mutate(client, "POST", "/auth/refresh")).status_code == 204
    assert client.cookies.get(REFRESH) != original_refresh
    assert client.cookies.get(ACCESS) != original_access
    assert (await client.get("/api/v1/users/me")).status_code == 200
    second = client_factory()
    second.cookies.set(REFRESH, original_refresh, path=AUTH)
    second.cookies.set("sf_csrf", original_csrf["X-CSRF-Token"], path=API)
    replayed = await second.post("/api/v1/auth/refresh", headers=original_csrf)
    assert replayed.status_code == 401
    assert (await client.get("/api/v1/users/me")).status_code == 401
    assert (await mutate(client, "POST", "/auth/refresh")).status_code == 401


async def test_expired_access_and_password_change(client, client_factory, app, monkeypatch):
    import app.security as security

    initial_now = utcnow()
    with monkeypatch.context() as patch:
        patch.setattr(security, "utcnow", lambda: initial_now - timedelta(minutes=16))
        payload, _ = await signup(client)
    assert (await client.get("/api/v1/users/me")).status_code == 401
    assert (await mutate(client, "POST", "/auth/refresh")).status_code == 204
    second = client_factory()
    login = {"email": payload["email"], "password": payload["password"]}
    assert (await mutate(second, "POST", "/auth/login", json=login)).status_code == 200
    assert (
        await mutate(
            client,
            "PUT",
            "/users/me/password",
            json={
                "current_password": "wrong",
                "new_password": "new-strong-password",
            },
        )
    ).status_code == 400
    assert (
        await mutate(
            client,
            "PUT",
            "/users/me/password",
            json={
                "current_password": login["password"],
                "new_password": "new-strong-password",
            },
        )
    ).status_code == 204
    assert (await client.get("/api/v1/users/me")).status_code == 401
    assert (await second.get("/api/v1/users/me")).status_code == 401
    assert (await mutate(second, "POST", "/auth/refresh")).status_code == 401
    assert (await mutate(client, "POST", "/auth/login", json=login)).status_code == 401
    assert (
        await mutate(
            client,
            "POST",
            "/auth/login",
            json={
                **login,
                "password": "new-strong-password",
            },
        )
    ).status_code == 200


async def test_rate_limit(client):
    for _ in range(10):
        assert (await client.post("/api/v1/auth/login")).status_code in {403, 422}
    response = await client.post("/api/v1/auth/login")
    assert response.status_code == 429
    assert int(response.headers["retry-after"]) > 0
    assert response.json()["error"]["code"] == "RATE_LIMITED"


async def test_production_session_cookies(database_url):
    import httpx

    from app.config import Settings
    from app.main import create_app

    origin = "https://soundflow.example.com"
    app = create_app(
        Settings(
            environment="production",
            database_url=database_url,
            secret="example-test-only" * 4,
            origins=[origin],
        )
    )
    async with (
        app.router.lifespan_context(app),
        httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url=origin,
        ) as client,
    ):
        csrf = (await client.get("/api/v1/auth/csrf")).json()["csrf_token"]
        response = await client.post(
            "/api/v1/auth/register",
            json={
                "username": "production test",
                "email": f"prod-{csrf[10:20].lower()}@example.com",
                "password": "a strong password",
            },
            headers={"X-CSRF-Token": csrf, "Origin": origin},
        )
        assert response.status_code == 201, response.text
        assert all("Secure" in cookie for cookie in response.headers.get_list("set-cookie"))
        assert (await client.get("/docs")).status_code == 404
        assert (await client.get("/openapi.json")).status_code == 404
        assert (await client.get("/api/v1/users/me")).status_code == 200
        assert BASE_URL != origin
