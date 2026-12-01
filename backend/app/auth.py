from fastapi import APIRouter, Request, Response

from app import accounts
from app import schemas as s
from app.db import DB
from app.repositories import user_profile
from app.security import (
    API,
    CSRF,
    REFRESH,
    REFRESH_SECONDS,
    CurrentUser,
    clear_session,
    csrf_context,
    csrf_value,
    identity,
    set_cookie,
    set_session,
)

router = APIRouter(tags=["auth"])


def rotate_csrf(request, response, family):
    config = request.app.state.config
    value = csrf_value(config, family)
    set_cookie(response, config, CSRF, value, API, REFRESH_SECONDS)
    return value


def write_session(request, response, session):
    set_session(
        response, request.app.state.config, session.user_id, session.family, session.refresh
    )


@router.get("/auth/csrf")
async def get_csrf(request: Request, response: Response, db: DB) -> s.CsrfResponse:
    token = await accounts.refresh_record(db, request.cookies.get(REFRESH))
    claims = identity(request)
    family = token.family_id if token else claims[1] if claims else None
    existing = request.cookies.get(CSRF, "")
    if csrf_context(request.app.state.config, existing) == str(family or "anonymous"):
        return s.CsrfResponse(csrf_token=existing)
    return s.CsrfResponse(csrf_token=rotate_csrf(request, response, family))


@router.post("/auth/register", status_code=201)
async def register(payload: s.Register, request: Request, response: Response, db: DB) -> s.User:
    result, session = await accounts.register_account(db, payload)
    write_session(request, response, session)
    rotate_csrf(request, response, session.family)
    return result


@router.post("/auth/login")
async def login(payload: s.Login, request: Request, response: Response, db: DB) -> s.User:
    result, session = await accounts.login_account(
        db, payload, request.app.state.dummy_hash, request.cookies.get(REFRESH)
    )
    write_session(request, response, session)
    rotate_csrf(request, response, session.family)
    return result


@router.post("/auth/refresh", status_code=204)
async def refresh(request: Request, response: Response, db: DB):
    session = await accounts.rotate_refresh(db, request.cookies.get(REFRESH))
    write_session(request, response, session)
    set_cookie(
        response, request.app.state.config, CSRF, request.cookies[CSRF], API, REFRESH_SECONDS
    )


@router.post("/auth/logout", status_code=204)
async def logout(request: Request, response: Response, db: DB):
    await accounts.logout_account(
        db, request.cookies.get(REFRESH), identity(request, allow_expired=True)
    )
    clear_session(response, request.app.state.config)
    rotate_csrf(request, response, None)


@router.get("/users/me", tags=["users"])
async def me(user: CurrentUser, db: DB) -> s.User:
    return await user_profile(db, user.id)


@router.patch("/users/me", tags=["users"])
async def update_profile(payload: s.ProfileUpdate, user: CurrentUser, db: DB) -> s.User:
    return await accounts.update_username(db, user, payload.username)


@router.put("/users/me/password", status_code=204, tags=["users"])
async def change_password(
    payload: s.PasswordChange, user: CurrentUser, db: DB, request: Request, response: Response
):
    await accounts.replace_password(db, user, payload)
    clear_session(response, request.app.state.config)
