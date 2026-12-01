from dataclasses import dataclass
from datetime import timedelta
from secrets import token_urlsafe
from uuid import UUID, uuid4

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert

from app import models as m
from app import schemas as s
from app.errors import ApiError, unauthorized
from app.repositories import user_profile
from app.security import REFRESH_SECONDS, digest, hash_password, utcnow, verify_password


@dataclass(frozen=True)
class Session:
    user_id: int
    family: UUID
    refresh: str


async def issue_session(db, user_id, family):
    raw = token_urlsafe(48)
    db.add(
        m.RefreshToken(
            user_id=user_id,
            family_id=family,
            token_hash=digest(raw),
            expires_at=utcnow() + timedelta(seconds=REFRESH_SECONDS),
        )
    )
    await db.commit()
    return Session(user_id, family, raw)


async def refresh_record(db, raw):
    if raw:
        return await db.scalar(
            select(m.RefreshToken).where(m.RefreshToken.token_hash == digest(raw))
        )
    return None


async def revoke(db, user_id, family=None):
    query = update(m.RefreshToken).where(
        m.RefreshToken.user_id == user_id, m.RefreshToken.revoked_at.is_(None)
    )
    if family is not None:
        query = query.where(m.RefreshToken.family_id == family)
    await db.execute(query.values(revoked_at=utcnow()))


async def lock_user(db, user_id):
    # All operations that create or revoke credentials take the same user row lock.
    return await db.scalar(
        select(m.User)
        .where(m.User.id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def invalid_credentials():
    return ApiError(401, "INVALID_CREDENTIALS", "Неверный email или пароль")


async def register_account(db, payload: s.Register):
    encoded = await hash_password(payload.password)
    statement = (
        insert(m.User)
        .values(
            email=payload.email,
            username=payload.username,
            password_hash=encoded,
        )
        .on_conflict_do_nothing(index_elements=[m.User.email])
        .returning(m.User.id)
    )
    user_id = await db.scalar(statement)
    if user_id is None:
        raise ApiError(409, "EMAIL_EXISTS", "Этот email уже зарегистрирован")
    result = await user_profile(db, user_id)
    session = await issue_session(db, user_id, uuid4())
    return result, session


async def login_account(db, payload: s.Login, dummy_hash, previous_refresh):
    user = await db.scalar(select(m.User).where(m.User.email == payload.email))
    encoded = user.password_hash if user else dummy_hash
    valid = await verify_password(encoded, payload.password)
    if user is None or not valid:
        raise invalid_credentials()
    user = await lock_user(db, user.id)
    if user is None or not user.is_active or user.password_hash != encoded:
        raise invalid_credentials()
    result = await user_profile(db, user.id)
    previous = await refresh_record(db, previous_refresh)
    if previous and previous.user_id == user.id:
        await revoke(db, user.id, previous.family_id)
    session = await issue_session(db, user.id, uuid4())
    return result, session


async def rotate_refresh(db, raw):
    token = await refresh_record(db, raw)
    if token is None:
        raise unauthorized()
    user = await lock_user(db, token.user_id)
    if user is None or not user.is_active:
        raise unauthorized()
    await db.refresh(token)
    if token.revoked_at is not None:
        await revoke(db, user.id, token.family_id)
        await db.commit()
        raise unauthorized()
    if token.expires_at <= utcnow():
        raise unauthorized()
    token.revoked_at = utcnow()
    return await issue_session(db, user.id, token.family_id)


async def logout_account(db, raw, claims):
    token = await refresh_record(db, raw)
    if token:
        claims = token.user_id, token.family_id
    if claims:
        user_id, family = claims
        await lock_user(db, user_id)
        await revoke(db, user_id, family)
        await db.commit()


async def update_username(db, user, username):
    user.username = username
    result = await user_profile(db, user.id)
    await db.commit()
    return result


async def replace_password(db, user, payload: s.PasswordChange):
    encoded = user.password_hash
    if not await verify_password(encoded, payload.current_password):
        raise ApiError(400, "INVALID_PASSWORD", "Неверный текущий пароль")
    new_hash = await hash_password(payload.new_password)
    user = await lock_user(db, user.id)
    if user is None or not user.is_active or user.password_hash != encoded:
        raise unauthorized()
    user.password_hash = new_hash
    await revoke(db, user.id)
    await db.commit()
