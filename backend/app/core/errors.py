"""One error contract: every failure returns {"code": ..., "message": ...}."""

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

INVALID_CREDENTIALS_MESSAGE = "Email o contraseña incorrectos"


class AppError(Exception):
    """Application error carrying a machine-readable code and a user-facing message."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def email_already_registered() -> AppError:
    return AppError(
        status.HTTP_409_CONFLICT,
        "EMAIL_ALREADY_REGISTERED",
        "Ese email ya está registrado",
    )


def invalid_credentials() -> AppError:
    # US-04: generic message that never reveals whether the email exists.
    return AppError(
        status.HTTP_401_UNAUTHORIZED,
        "INVALID_CREDENTIALS",
        INVALID_CREDENTIALS_MESSAGE,
    )


def unauthorized() -> AppError:
    return AppError(status.HTTP_401_UNAUTHORIZED, "UNAUTHORIZED", "No autorizado")


def demo_read_only() -> AppError:
    return AppError(
        status.HTTP_403_FORBIDDEN, "DEMO_READ_ONLY", "La cuenta demo es de solo lectura"
    )


def error_envelope(code: str, message: str) -> dict[str, str]:
    return {"code": code, "message": message}


async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content=error_envelope(exc.code, exc.message),
    )


async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=error_envelope("VALIDATION_ERROR", "Datos inválidos"),
    )


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)


__all__: list[str] = [
    "AppError",
    "demo_read_only",
    "email_already_registered",
    "error_envelope",
    "invalid_credentials",
    "register_error_handlers",
    "unauthorized",
    "INVALID_CREDENTIALS_MESSAGE",
]
