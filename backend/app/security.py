import hashlib
import hmac
from datetime import UTC, datetime, timedelta
from secrets import token_urlsafe
from typing import Annotated
from uuid import UUID, uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import Depends, Request, Response
from jwt import InvalidTokenError
from sqlalchemy import select
from starlette.concurrency import run_in_threadpool

from app.config import Settings
from app.db import DB
from app.errors import ApiError, forbidden, unauthorized
from app.models import RefreshToken, User

ACCESS_SECONDS = 900
REFRESH_SECONDS = 7 * 86400
ACCESS = "sf_access"
REFRESH = "sf_refresh"
CSRF = "sf_csrf"
API = "/api/v1"
AUTH = f"{API}/auth"
ISSUER = "soundflow"
AUDIENCE = "soundflow-web"
hasher = PasswordHasher()


def utcnow():
    return datetime.now(UTC)


async def hash_password(value: str):
    return await run_in_threadpool(hasher.hash, value)


async def verify_password(encoded: str, candidate: str):
    try:
        return await run_in_threadpool(hasher.verify, encoded, candidate)
    except VerificationError:
        return False


def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def access_token(config: Settings, user_id: int, family: UUID):
    now = utcnow()
    return jwt.encode(
        {
            "sub": str(user_id),
            "sid": str(family),
            "iss": ISSUER,
            "aud": AUDIENCE,
            "iat": now,
            "exp": now + timedelta(seconds=ACCESS_SECONDS),
            "jti": str(uuid4()),
            "token_type": "access",
        },
        config.secret.get_secret_value(),
        algorithm="HS256",
    )


def identity(request: Request, *, allow_expired: bool = False):
    token = request.cookies.get(ACCESS)
    if not token:
        return None
    try:
        claims = jwt.decode(
            token,
            request.app.state.config.secret.get_secret_value(),
            algorithms=["HS256"],
            audience=AUDIENCE,
            issuer=ISSUER,
            options={
                "require": ["sub", "exp", "iat", "jti", "iss", "aud", "token_type", "sid"],
                "verify_exp": not allow_expired,
            },
        )
        user = int(claims["sub"])
        if claims["token_type"] == "access" and 0 < user <= 9007199254740991:
            return user, UUID(claims["sid"])
    except (InvalidTokenError, ValueError, TypeError):
        return None
    return None


async def optional_user(request: Request, db: DB):
    claims = identity(request)
    if claims is None:
        return None
    user_id, family = claims
    active = (
        select(RefreshToken.id)
        .where(
            RefreshToken.user_id == user_id,
            RefreshToken.family_id == family,
            RefreshToken.revoked_at.is_(None),
            RefreshToken.expires_at > utcnow(),
        )
        .exists()
    )
    return await db.scalar(select(User).where(User.id == user_id, User.is_active, active))


OptionalUser = Annotated[User | None, Depends(optional_user)]


async def require_user(user: OptionalUser):
    if user is None:
        raise unauthorized()
    return user


CurrentUser = Annotated[User, Depends(require_user)]


async def require_admin(user: CurrentUser):
    if user.role != "admin":
        raise forbidden()
    return user


Admin = Annotated[User, Depends(require_admin)]


def set_cookie(response, config, name, value, path, max_age):
    response.set_cookie(
        name,
        value,
        path=path,
        max_age=max_age,
        secure=config.secure,
        httponly=True,
        samesite="lax",
    )


def set_session(response: Response, config: Settings, user_id: int, family: UUID, refresh: str):
    set_cookie(response, config, ACCESS, access_token(config, user_id, family), API, ACCESS_SECONDS)
    set_cookie(response, config, REFRESH, refresh, AUTH, REFRESH_SECONDS)


def clear_session(response: Response, config: Settings):
    for name, path in ((ACCESS, API), (REFRESH, AUTH), (CSRF, API)):
        response.delete_cookie(name, path=path, secure=config.secure, httponly=True, samesite="lax")


def sign_csrf(config: Settings, context: str):
    return hmac.new(
        config.secret.get_secret_value().encode(), f"csrf:{context}".encode(), hashlib.sha256
    ).hexdigest()


def csrf_value(config: Settings, family: UUID | None):
    context = f"{family or 'anonymous'}.{token_urlsafe(24)}"
    return f"{context}.{sign_csrf(config, context)}"


def csrf_context(config: Settings, value: str):
    if len(value) > 160 or not value.isascii():
        return None
    parts = value.split(".")
    if len(parts) != 3:
        return None
    context = ".".join(parts[:2])
    if not hmac.compare_digest(parts[2], sign_csrf(config, context)):
        return None
    return parts[0]


async def csrf(request: Request, db: DB):
    if request.method not in {"POST", "PUT", "PATCH", "DELETE"}:
        return
    config = request.app.state.config
    origin = request.headers.get("origin")
    if origin is not None and origin not in config.origins:
        raise ApiError(403, "CSRF_INVALID", "Недопустимый источник запроса")

    header = request.headers.get("x-csrf-token", "")
    cookie = request.cookies.get(CSRF, "")
    context = csrf_context(config, header)
    valid = context is not None and cookie.isascii() and hmac.compare_digest(header, cookie)
    if valid:
        # The refresh cookie is scoped to auth routes. Elsewhere the access JWT
        # can identify the family even during an automatic refresh retry.
        raw_refresh = request.cookies.get(REFRESH) if request.url.path.startswith(AUTH) else None
        claims = identity(request, allow_expired=True)
        if raw_refresh:
            family = await db.scalar(
                select(RefreshToken.family_id).where(RefreshToken.token_hash == digest(raw_refresh))
            )
            if family is not None:
                return _check_context(context, family)
        if claims is None:
            # When the browser drops the expired access cookie, the auth
            # dependency handles the 401. The signed cookie still has to match.
            return
        return _check_context(context, claims[1])
    raise ApiError(403, "CSRF_INVALID", "Обновите токен безопасности и повторите запрос")


def _check_context(context: str, family: UUID):
    if context != str(family):
        raise ApiError(403, "CSRF_INVALID", "Токен безопасности относится к другой сессии")
