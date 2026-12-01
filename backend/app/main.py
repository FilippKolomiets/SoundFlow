import asyncio
from contextlib import asynccontextmanager, suppress
from secrets import token_urlsafe

import httpx
from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import admin, auth, catalog, library
from app.config import Settings, settings
from app.db import DB
from app.errors import ApiError, error_response
from app.http import RequestMiddleware, configure_logging
from app.jobs import recover_jobs, run_worker, synchronize
from app.providers import JamendoProvider, LocalDemoProvider
from app.schemas import ErrorResponse
from app.security import ACCESS, API, CSRF, REFRESH, csrf, hash_password

ERRORS = {
    code: {"model": ErrorResponse, "description": explanation}
    for code, explanation in {
        400: "Invalid operation",
        401: "Authentication required",
        403: "Permission or CSRF denied",
        404: "Resource not found",
        409: "Conflict",
        413: "Request body exceeds 64 KiB",
        422: "Validation error",
        429: "Rate limit exceeded",
        500: "Internal server error",
        502: "Provider unavailable",
        503: "Service unavailable",
    }.items()
}
ERRORS[429]["headers"] = {"Retry-After": {"schema": {"type": "integer"}, "description": "Seconds"}}


def describe_security(schema):
    schemes = schema["components"].setdefault("securitySchemes", {})
    for label, cookie in (("Session", ACCESS), ("Refresh", REFRESH), ("CsrfCookie", CSRF)):
        schemes[label] = {"type": "apiKey", "in": "cookie", "name": cookie}
    schemes["CsrfHeader"] = {"type": "apiKey", "in": "header", "name": "X-CSRF-Token"}
    for path, methods in schema["paths"].items():
        if not path.startswith(API + "/"):
            continue
        endpoint = path.removeprefix(API)
        for method, operation in methods.items():
            requirements = {}
            if method in {"post", "put", "patch", "delete"}:
                requirements.update(CsrfCookie=[], CsrfHeader=[])
            if endpoint == "/auth/refresh":
                requirements["Refresh"] = []
            if endpoint.startswith(("/users/me", "/admin/")) or (
                method in {"post", "put", "patch", "delete"}
                and (endpoint.startswith("/playlists") or endpoint.endswith("/like"))
            ):
                requirements["Session"] = []
            if endpoint.startswith("/admin/"):
                operation["description"] = "Requires the admin role."
            if endpoint == "/playlists" and method == "get":
                operation["description"] = (
                    "Scope mine requires an active session. Scope public is public."
                )
                operation["security"] = [{"Session": []}, {}]
            elif requirements:
                operation["security"] = [requirements]


def create_app(config: Settings | None = None, provider_transport=None):
    config = config or settings()

    @asynccontextmanager
    async def lifespan(app):
        configure_logging()
        engine = create_async_engine(
            config.database_url,
            pool_pre_ping=True,
            pool_size=5,
            max_overflow=5,
            pool_timeout=5,
            hide_parameters=True,
            connect_args={"timeout": 5, "command_timeout": 15},
        )
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        app.state.sessions = sessions
        app.state.dummy_hash = await hash_password(token_urlsafe(32))
        demo = LocalDemoProvider(config)
        worker = None
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(10, connect=3),
                limits=httpx.Limits(max_connections=8),
                transport=provider_transport,
                follow_redirects=False,
                trust_env=False,
            ) as client:
                jamendo = JamendoProvider(client, config)
                app.state.jamendo = jamendo
                if config.demo_catalog:
                    items = await demo.catalog()
                    async with sessions.begin() as db:
                        await synchronize(db, demo.name, items)
                await recover_jobs(sessions)
                app.state.wake_worker = asyncio.Event()
                primary = jamendo if config.jamendo_client_id or not config.demo_catalog else demo
                worker = asyncio.create_task(run_worker(sessions, primary, app.state.wake_worker))
                try:
                    yield
                finally:
                    worker.cancel()
                    with suppress(asyncio.CancelledError):
                        await worker
        finally:
            await engine.dispose()

    app = FastAPI(
        title="SoundFlow",
        version="1.0",
        lifespan=lifespan,
        docs_url=None if config.secure else "/docs",
        redoc_url=None,
        openapi_url=None if config.secure else "/openapi.json",
        swagger_ui_oauth2_redirect_url=None,
        redirect_slashes=False,
    )
    app.state.config = config
    app.add_middleware(RequestMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.origins,
        allow_credentials=True,
        allow_methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Content-Type", "X-CSRF-Token"],
        expose_headers=["X-Request-ID", "Retry-After"],
    )

    @app.exception_handler(ApiError)
    async def handle_api(request: Request, error: ApiError):
        return error_response(request, error)

    @app.exception_handler(RequestValidationError)
    async def handle_validation(request: Request, error: RequestValidationError):
        details = [
            {
                "field": ".".join(map(str, item["loc"][1:])) or "body",
                "message": "Некорректное значение",
            }
            for item in error.errors()
        ][:24]
        return error_response(
            request,
            ApiError(422, "VALIDATION_ERROR", "Проверьте введённые данные", details=details),
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http(request: Request, error: StarletteHTTPException):
        from app.errors import not_found

        if error.status_code == 404:
            return error_response(request, not_found())
        return error_response(
            request,
            ApiError(error.status_code, "HTTP_ERROR", "Ошибка запроса", headers=error.headers),
        )

    api = APIRouter(prefix=API, dependencies=[Depends(csrf)], responses=ERRORS)
    for router in (auth.router, catalog.router, library.router, admin.router):
        api.include_router(router)

    @app.get("/health", tags=["system"])
    @api.get("/health", tags=["system"], include_in_schema=False)
    async def health():
        return {"status": "ok"}

    @app.get("/ready", tags=["system"], responses={503: ERRORS[503]})
    @api.get("/ready", tags=["system"], include_in_schema=False)
    async def ready(db: DB):
        try:
            await db.execute(text("SELECT 1"))
        except (SQLAlchemyError, OSError, TimeoutError):
            raise ApiError(503, "DATABASE_UNAVAILABLE", "База данных недоступна") from None
        return {"status": "ready"}

    app.include_router(api)
    build_schema = app.openapi

    def openapi():
        schema = build_schema()
        describe_security(schema)
        return schema

    app.openapi = openapi
    return app


app = create_app()
