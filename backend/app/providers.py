import json
from dataclasses import dataclass
from datetime import date
from typing import Protocol
from urllib.parse import urlsplit

import httpx
from starlette.concurrency import run_in_threadpool

from app.config import Settings
from app.errors import ApiError, not_found


@dataclass(frozen=True)
class CatalogTrack:
    id: str
    title: str
    duration: int
    artist_id: str
    artist_name: str
    artist_image: str | None
    album_id: str | None
    album_title: str | None
    album_cover: str | None
    album_date: date | None
    cover: str | None
    license: str | None
    genres: tuple[str, ...]


class MusicProvider(Protocol):
    name: str

    async def catalog(self) -> list[CatalogTrack]: ...


def parse_date(value):
    try:
        return date.fromisoformat(value) if value else None
    except (ValueError, TypeError):
        return None


class LocalDemoProvider:
    name = "demo"

    def __init__(self, config: Settings):
        self.path = config.demo_audio_dir / "catalog.json"

    async def catalog(self):
        data = await run_in_threadpool(self.path.read_text, encoding="utf-8")
        return [
            CatalogTrack(
                id=str(item["id"]),
                title=item["title"],
                duration=item["duration"],
                artist_id=str(item["artist"]["id"]),
                artist_name=item["artist"]["name"],
                artist_image=item["artist"]["image_url"],
                album_id=str(album["id"]) if (album := item["album"]) else None,
                album_title=album["title"] if album else None,
                album_cover=album["cover_url"] if album else None,
                album_date=parse_date(album["release_date"]) if album else None,
                cover=item["cover"],
                license=None,
                genres=tuple(item["genres"]),
            )
            for item in json.loads(data)
        ]


def verified_url(raw, domain, *, allow_http=False):
    if not isinstance(raw, str) or not raw or len(raw) > 2048:
        return None
    if not raw.isascii() or any(ord(char) < 33 or char == "\\" for char in raw):
        return None
    try:
        url = urlsplit(raw)
        host = url.hostname or ""
        if (
            url.scheme in ({"http", "https"} if allow_http else {"https"})
            and (host == domain or host.endswith("." + domain))
            and url.username is None
            and url.password is None
            and url.port is None
        ):
            return url
    except ValueError:
        pass
    return None


def jamendo_url(raw):
    url = verified_url(raw, "jamendo.com")
    return url.geturl() if url else None


class JamendoProvider:
    name = "jamendo"
    endpoint = "https://api.jamendo.com/v3.0/tracks/"

    def __init__(self, client: httpx.AsyncClient, config: Settings):
        self.client = client
        self.config = config

    async def _fetch(self, **params):
        if not self.config.jamendo_client_id or not self.config.jamendo_license_paths:
            raise ApiError(
                503, "PROVIDER_NOT_CONFIGURED", "Настройте ключ и разрешённые лицензии Jamendo"
            )
        query = {
            "client_id": self.config.jamendo_client_id.get_secret_value(),
            "format": "json",
            "type": "single albumtrack",
        }
        try:
            response = await self.client.get(self.endpoint, params=query | params)
            response.raise_for_status()
            body = response.json()
            if body["headers"]["status"] != "success" or not isinstance(body["results"], list):
                raise ValueError("Invalid catalog response")
            return body["results"]
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            raise ApiError(502, "PROVIDER_ERROR", "Музыкальный источник недоступен") from None

    def _license(self, raw):
        url = verified_url(raw, "creativecommons.org", allow_http=True)
        if url and url.path.rstrip("/") in self.config.jamendo_license_paths:
            return f"https://creativecommons.org{url.path}"
        return None

    async def stream(self, provider_id):
        rows = await self._fetch(id=provider_id, limit=1)
        for row in rows:
            if (
                isinstance(row, dict)
                and str(row.get("id")) == provider_id
                and self._license(row.get("license_ccurl"))
            ):
                if url := jamendo_url(row.get("audio")):
                    return url
        raise not_found()

    async def catalog(self):
        catalog = []
        for offset in range(0, self.config.jamendo_limit, 100):
            limit = min(100, self.config.jamendo_limit - offset)
            rows = await self._fetch(
                limit=limit, offset=offset, include="musicinfo+licenses", order="id"
            )
            for row in rows:
                if isinstance(row, dict) and (item := self._map(row)):
                    catalog.append(item)
            if len(rows) < limit:
                break
        return catalog

    def _map(self, row):
        license_url = self._license(row.get("license_ccurl"))
        if not license_url or not jamendo_url(row.get("audio")):
            return None
        try:
            track_id = str(row["id"])
            artist_id = str(row["artist_id"])
            duration = int(row["duration"])
            title = row["name"].strip()[:255]
            artist = row["artist_name"].strip()[:255]
            if not all((track_id, artist_id, title, artist)) or not 1 <= duration <= 86400:
                return None
            if not track_id.isascii() or not track_id.isdecimal() or len(track_id) > 100:
                return None
            if not artist_id.isascii() or not artist_id.isdecimal() or len(artist_id) > 100:
                return None
            album_title = (row.get("album_name") or "").strip()[:255]
            album_id = str(row.get("album_id") or "")
            has_album = album_id.isascii() and album_id.isdecimal() and len(album_id) <= 100
            tags = (row.get("musicinfo") or {}).get("tags", {}).get("genres", [])
            album_cover = jamendo_url(row.get("album_image"))
            cover = jamendo_url(row.get("image"))
            return CatalogTrack(
                id=track_id,
                title=title,
                duration=duration,
                artist_id=artist_id,
                artist_name=artist,
                artist_image=None,
                album_id=album_id if has_album and album_title else None,
                album_title=album_title if has_album else None,
                album_cover=album_cover,
                album_date=parse_date(row.get("album_releasedate")),
                cover=cover if cover != album_cover else None,
                license=license_url,
                genres=tuple(
                    dict.fromkeys(
                        tag.strip().lower()[:100]
                        for tag in tags
                        if isinstance(tag, str) and tag.strip()
                    )
                )[:30],
            )
        except (KeyError, ValueError, TypeError, AttributeError):
            return None
