import json
import logging
from collections import OrderedDict, deque
from time import monotonic
from uuid import uuid4

from fastapi import Request

from app.errors import ApiError, error_response

logger = logging.getLogger("soundflow.http")
MAX_BODY_BYTES = 64 * 1024
MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class JsonFormatter(logging.Formatter):
    fields = ("method", "route", "status", "duration_ms", "request_id", "job_id", "kind", "count")

    def format(self, record):
        return json.dumps(
            {
                "level": record.levelname,
                "event": record.getMessage(),
                **{name: getattr(record, name) for name in self.fields if hasattr(record, name)},
            },
            ensure_ascii=False,
        )


def configure_logging():
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    log = logging.getLogger("soundflow")
    log.handlers[:] = [handler]
    log.setLevel(logging.INFO)
    log.propagate = False
    # httpx normally logs full request URLs, which can include a client ID.
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)


class RateLimiter:
    def __init__(self):
        self.buckets = OrderedDict()

    def check(self, key, limit, window=60):
        now = monotonic()
        while self.buckets:
            _, oldest = next(iter(self.buckets.items()))
            if oldest[-1] > now - window:
                break
            self.buckets.popitem(last=False)
        if key not in self.buckets and len(self.buckets) >= 20_000:
            raise ApiError(
                429, "RATE_LIMITED", "Слишком много запросов", headers={"Retry-After": "60"}
            )
        bucket = self.buckets.setdefault(key, deque())
        while bucket and bucket[0] <= now - window:
            bucket.popleft()
        if len(bucket) >= limit:
            retry = max(1, int(bucket[0] + window - now) + 1)
            raise ApiError(
                429,
                "RATE_LIMITED",
                "Слишком много запросов",
                headers={"Retry-After": str(retry)},
            )
        bucket.append(now)
        self.buckets.move_to_end(key)


def rate_rule(request: Request):
    path = request.url.path.removesuffix("/")
    if request.method == "POST":
        for action, limit in (("register", 10), ("login", 10), ("refresh", 30)):
            if path == f"/api/v1/auth/{action}":
                return action, limit
    if path == "/api/v1/admin" or path.startswith("/api/v1/admin/"):
        return "admin", 120
    if (
        path in {"/api/v1/tracks", "/api/v1/artists", "/api/v1/albums"}
        and "q" in request.query_params
    ):
        return "search", 120
    return None


class RequestMiddleware:
    def __init__(self, app):
        self.app = app
        self.limiter = RateLimiter()

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        request = Request(scope, receive)
        request.state.request_id = str(uuid4())
        started = monotonic()
        response_status = None

        async def send_with_headers(message):
            nonlocal response_status
            if message["type"] == "http.response.start":
                response_status = message["status"]
                headers = message.setdefault("headers", [])
                headers.extend(
                    [
                        (b"x-request-id", request.state.request_id.encode()),
                        (b"x-content-type-options", b"nosniff"),
                        (b"referrer-policy", b"no-referrer"),
                        (b"x-frame-options", b"DENY"),
                    ]
                )
                if request.url.path.startswith("/api/"):
                    headers.append((b"cache-control", b"no-store"))
            await send(message)

        try:
            if rule := rate_rule(request):
                category, limit = rule
                ip = request.client.host if request.client else "unknown"
                self.limiter.check((category, ip), limit)

            if request.method in MUTATING_METHODS:
                body = bytearray()
                async for part in request.stream():
                    if len(body) + len(part) > MAX_BODY_BYTES:
                        raise ApiError(413, "BODY_TOO_LARGE", "Тело запроса слишком большое")
                    body.extend(part)

                async def replay():
                    nonlocal body
                    if body is not None:
                        payload = bytes(body)
                        body = None
                        return {"type": "http.request", "body": payload, "more_body": False}
                    return await receive()

                await self.app(scope, replay, send_with_headers)
            else:
                await self.app(scope, receive, send_with_headers)
        except ApiError as error:
            await error_response(request, error)(scope, receive, send_with_headers)
        except Exception as error:
            logger.error(
                "request_failed",
                extra={
                    "request_id": request.state.request_id,
                    "kind": type(error).__name__,
                },
            )
            if response_status is not None:
                raise
            response = error_response(request, ApiError(500, "INTERNAL_ERROR", "Внутренняя ошибка"))
            await response(scope, receive, send_with_headers)
        finally:
            route = getattr(scope.get("route"), "path", "system_or_unknown")
            logger.info(
                "request",
                extra={
                    "method": request.method,
                    "route": route,
                    "status": response_status,
                    "duration_ms": round((monotonic() - started) * 1000, 1),
                    "request_id": request.state.request_id,
                },
            )
