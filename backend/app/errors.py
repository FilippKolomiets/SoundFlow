from fastapi import Request
from fastapi.responses import JSONResponse


class ApiError(Exception):
    def __init__(self, status, code, message, *, headers=None, details=None):
        super().__init__(code)
        self.status = status
        self.code = code
        self.message = message
        self.headers = headers
        self.details = details


def error_response(request: Request, error: ApiError):
    return JSONResponse(
        {
            "error": {"code": error.code, "message": error.message, "details": error.details},
            "request_id": request.state.request_id,
        },
        status_code=error.status,
        headers=error.headers,
    )


def not_found():
    return ApiError(404, "NOT_FOUND", "Ресурс не найден")


def unauthorized():
    return ApiError(401, "UNAUTHORIZED", "Требуется вход в аккаунт")


def forbidden():
    return ApiError(403, "FORBIDDEN", "Недостаточно прав")
