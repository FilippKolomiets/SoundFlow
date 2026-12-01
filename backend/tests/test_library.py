import asyncio
from datetime import timedelta
from uuid import uuid4

from app.security import utcnow
from tests.conftest import csrf_header, mutate, signup


async def test_catalog_search_filters_and_audio(client):
    assert (await client.get("/ready")).status_code == 200
    catalog = (await client.get("/api/v1/tracks", params={"limit": 1})).json()
    assert catalog["total"] >= 16
    assert catalog["total_pages"] == catalog["total"]
    track = catalog["items"][0]
    page2 = (await client.get("/api/v1/tracks", params={"limit": 1, "page": 2})).json()
    assert page2["items"][0]["id"] != track["id"]
    results = (await client.get("/api/v1/tracks", params={"q": "арка"})).json()
    assert any(item["title"] == "Арка на рассвете" for item in results["items"])
    assert (await client.get("/api/v1/tracks", params={"q": "%_"})).json()["total"] == 0
    assert (await client.get("/api/v1/tracks", params={"limit": 101})).status_code == 422
    pinned = (
        await client.get(
            "/api/v1/tracks",
            params={
                "artist_id": track["artist"]["id"],
                "album_id": track["album"]["id"],
                "genre_id": track["genres"][0]["id"],
            },
        )
    ).json()["items"]
    assert track["id"] in [item["id"] for item in pinned]
    assert (await client.get(f"/api/v1/artists/{track['artist']['id']}")).json() == track["artist"]
    assert (await client.get(f"/api/v1/albums/{track['album']['id']}")).json() == track["album"]
    assert (await client.get("/api/v1/genres")).status_code == 200
    stream = (await client.get(f"/api/v1/tracks/{track['id']}/stream")).json()
    audio = await client.get(stream["stream_url"], headers={"Range": "bytes=0-43"})
    assert audio.status_code == 206
    assert audio.headers["content-range"].startswith("bytes 0-43/")
    assert audio.content.startswith(b"RIFF") and b"WAVE" in audio.content


async def test_likes_are_idempotent(client):
    await signup(client)
    headers = await csrf_header(client)
    responses = await asyncio.gather(
        *[client.put("/api/v1/tracks/1/like", headers=headers) for _ in range(3)]
    )
    assert all(r.status_code == 200 and r.json()["is_liked"] for r in responses)
    assert (await client.get("/api/v1/users/me/likes")).json()["total"] == 1
    assert (await client.get("/api/v1/tracks/1")).json()["is_liked"]
    assert (await client.get("/api/v1/users/me")).json()["likes_count"] == 1
    for _ in range(2):
        response = await mutate(client, "DELETE", "/tracks/1/like")
        assert response.status_code == 200 and not response.json()["is_liked"]
    assert (await client.get("/api/v1/users/me/likes")).json()["total"] == 0


async def test_playlists_concurrency_order_and_privacy(client, client_factory):
    await signup(client)
    other = client_factory()
    await signup(other)
    anonymous = client_factory()
    created = await mutate(client, "POST", "/playlists", json={"name": "Утро"})
    assert created.status_code == 201, created.text
    path = f"/playlists/{created.json()['id']}"
    for visitor in (other, anonymous):
        assert (await visitor.get(f"/api/v1{path}")).status_code == 404
    assert (await mutate(other, "PATCH", path, json={"name": "Other"})).status_code == 404
    headers = await csrf_header(client)
    responses = await asyncio.gather(
        *[
            client.put(f"/api/v1{path}/tracks/{track_id}", headers=headers)
            for track_id in [1, 2, 1, 3]
        ]
    )
    assert [r.status_code for r in responses] == [204] * 4
    invalid = await mutate(client, "PATCH", f"{path}/tracks/reorder", json={"track_ids": [2, 2, 1]})
    assert invalid.status_code == 400
    result = await mutate(client, "PATCH", f"{path}/tracks/reorder", json={"track_ids": [3, 2, 1]})
    assert result.status_code == 200, result.text
    assert [(r["track"]["id"], r["position"]) for r in result.json()["tracks"]] == [
        (3, 0),
        (2, 1),
        (1, 2),
    ]
    assert (await mutate(client, "DELETE", f"{path}/tracks/2")).status_code == 204
    detail = (await client.get(f"/api/v1{path}")).json()
    assert detail["tracks_count"] == 2
    assert [(r["track"]["id"], r["position"]) for r in detail["tracks"]] == [(3, 0), (1, 1)]
    public = await mutate(client, "PATCH", path, json={"is_public": True, "description": "Утро"})
    assert public.status_code == 200 and public.json()["is_public"]
    assert (await anonymous.get(f"/api/v1{path}")).status_code == 200
    listing = (await anonymous.get("/api/v1/playlists?scope=public&limit=100")).json()
    assert any(item["id"] == public.json()["id"] for item in listing["items"])
    assert (await mutate(other, "DELETE", path)).status_code == 404
    assert (await mutate(client, "DELETE", path)).status_code == 204


async def test_history_is_monotonic_and_private(client, client_factory):
    await signup(client)
    visitor = client_factory()
    await signup(visitor)
    now = utcnow()
    session = f"/users/me/history/{uuid4()}"
    sample = {
        "track_id": 1,
        "started_at": (now - timedelta(seconds=15)).isoformat(),
        "ended_at": None,
        "listened_seconds": 10,
    }
    response = await mutate(client, "PUT", session, json=sample)
    assert response.status_code == 200, response.text
    assert "track_id" not in response.json()
    ended = await mutate(
        client,
        "PUT",
        session,
        json={
            **sample,
            "ended_at": now.isoformat(),
            "listened_seconds": 13,
        },
    )
    assert ended.status_code == 200
    stale = await mutate(client, "PUT", session, json=sample)
    assert stale.json() == ended.json()
    assert (await mutate(visitor, "PUT", session, json=sample)).status_code == 404
    assert (await client.get("/api/v1/users/me/history")).json()["total"] == 1
    assert (await visitor.get("/api/v1/users/me/history")).json()["total"] == 0
    impossible = await mutate(
        client,
        "PUT",
        f"/users/me/history/{uuid4()}",
        json={
            **sample,
            "listened_seconds": 100,
        },
    )
    assert impossible.status_code == 400
