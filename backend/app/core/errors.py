"""One error contract: every failure returns {"code": ..., "message": ...}."""

import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("spendwise")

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


def account_not_found() -> AppError:
    # BR-05: also used for foreign ids, without revealing ownership.
    return AppError(
        status.HTTP_404_NOT_FOUND,
        "ACCOUNT_NOT_FOUND",
        "La cuenta no existe",
    )


def account_name_taken() -> AppError:
    # BR-11: active account names are unique per user, case-insensitively.
    return AppError(
        status.HTTP_409_CONFLICT,
        "ACCOUNT_NAME_TAKEN",
        "Ya existe una cuenta activa con ese nombre",
    )


def category_not_found() -> AppError:
    # BR-05: also used for foreign ids, without revealing ownership.
    return AppError(
        status.HTTP_404_NOT_FOUND,
        "CATEGORY_NOT_FOUND",
        "La categoría no existe",
    )


def category_name_taken() -> AppError:
    # BR-15: active category names are unique per user and type, case-insensitively.
    return AppError(
        status.HTTP_409_CONFLICT,
        "CATEGORY_NAME_TAKEN",
        "Ya existe una categoría activa con ese nombre para ese tipo",
    )


def transaction_not_found() -> AppError:
    # BR-05: also used for foreign ids, without revealing ownership.
    return AppError(
        status.HTTP_404_NOT_FOUND,
        "TRANSACTION_NOT_FOUND",
        "El movimiento no existe",
    )


def transaction_type_mismatch() -> AppError:
    # BR-16: the transaction type must match the referenced category's type.
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "TRANSACTION_TYPE_MISMATCH",
        "La categoría elegida no corresponde al tipo de movimiento",
    )


def transaction_account_inactive() -> AppError:
    # BR-16: movements can only be created on active accounts.
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "TRANSACTION_ACCOUNT_INACTIVE",
        "La cuenta está archivada y no admite movimientos",
    )


def transaction_category_inactive() -> AppError:
    # BR-16: movements can only reference active categories.
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "TRANSACTION_CATEGORY_INACTIVE",
        "La categoría está archivada y no admite movimientos",
    )


def transaction_category_required() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "TRANSACTION_CATEGORY_REQUIRED",
        "Seleccioná una categoría para el movimiento",
    )


def transfer_same_account() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "TRANSFER_SAME_ACCOUNT",
        "La cuenta de origen y destino deben ser distintas",
    )


def transfer_destination_required() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "TRANSFER_DESTINATION_REQUIRED",
        "Seleccioná una cuenta de destino para la transferencia",
    )


def transfer_category_forbidden() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "TRANSFER_CATEGORY_FORBIDDEN",
        "Las transferencias no llevan categoría",
    )


def transaction_destination_forbidden() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "TRANSACTION_DESTINATION_FORBIDDEN",
        "Solo las transferencias tienen cuenta de destino",
    )


def budget_not_found() -> AppError:
    # BR-05: also used for foreign ids, without revealing ownership.
    return AppError(
        status.HTTP_404_NOT_FOUND,
        "BUDGET_NOT_FOUND",
        "El presupuesto no existe",
    )


def budget_category_not_expense() -> AppError:
    # BR-19: budgets only apply to expense categories.
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "BUDGET_CATEGORY_NOT_EXPENSE",
        "Solo se pueden presupuestar categorías de gasto",
    )


def budget_category_inactive() -> AppError:
    # BR-19: budgets only apply to active categories.
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "BUDGET_CATEGORY_INACTIVE",
        "La categoría está archivada y no admite presupuestos",
    )


def budget_limit_not_positive() -> AppError:
    # BR-02: a budget limit is strictly positive.
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "BUDGET_LIMIT_NOT_POSITIVE",
        "El límite debe ser mayor a cero",
    )


def budget_already_exists() -> AppError:
    # BR-20: one budget per category and month.
    return AppError(
        status.HTTP_409_CONFLICT,
        "BUDGET_ALREADY_EXISTS",
        "Ya existe un presupuesto para esa categoría en ese mes",
    )


def budget_identity_immutable() -> AppError:
    # A budget's category and month are fixed after creation.
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "BUDGET_IDENTITY_IMMUTABLE",
        "Un presupuesto no puede cambiar de categoría ni de mes",
    )


def date_filter_conflict() -> AppError:
    # D5: month and date_from/date_to are two overlapping date semantics.
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "DATE_FILTER_CONFLICT",
        "No se puede combinar el filtro de mes con un rango de fechas",
    )


def date_range_invalid() -> AppError:
    # D5: a range whose start is after its end cannot match anything.
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "DATE_RANGE_INVALID",
        "La fecha inicial no puede ser posterior a la final",
    )


def invalid_credentials() -> AppError:
    # US-04: generic message that never reveals whether the email exists.
    return AppError(
        status.HTTP_401_UNAUTHORIZED,
        "INVALID_CREDENTIALS",
        INVALID_CREDENTIALS_MESSAGE,
    )


def invalid_current_password() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "INVALID_CURRENT_PASSWORD",
        "La contraseña actual es incorrecta",
    )


def unauthorized() -> AppError:
    return AppError(status.HTTP_401_UNAUTHORIZED, "UNAUTHORIZED", "No autorizado")


def demo_read_only() -> AppError:
    return AppError(
        status.HTTP_403_FORBIDDEN, "DEMO_READ_ONLY", "La cuenta demo es de solo lectura"
    )


def goal_not_found() -> AppError:
    return AppError(
        status.HTTP_404_NOT_FOUND,
        "GOAL_NOT_FOUND",
        "La meta de ahorro no existe",
    )


def goal_target_not_positive() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "GOAL_TARGET_NOT_POSITIVE",
        "El monto objetivo debe ser mayor a cero",
    )


def goal_amount_negative() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "GOAL_AMOUNT_NEGATIVE",
        "El monto acumulado no puede ser negativo",
    )


def goal_contribution_not_positive() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "GOAL_CONTRIBUTION_NOT_POSITIVE",
        "El monto debe ser mayor a cero",
    )


def goal_insufficient_funds() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "GOAL_INSUFFICIENT_FUNDS",
        "No podés retirar más de lo acumulado en la meta",
    )


def installments_expense_only() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "INSTALLMENTS_EXPENSE_ONLY",
        "Las cuotas solo se aplican a gastos",
    )


def installment_amount_too_small() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "INSTALLMENT_AMOUNT_TOO_SMALL",
        "El monto por cuota debe ser mayor a cero",
    )


def recurring_not_found() -> AppError:
    return AppError(
        status.HTTP_404_NOT_FOUND,
        "RECURRING_NOT_FOUND",
        "La regla recurrente no existe",
    )


def recurring_end_date_invalid() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "RECURRING_END_DATE_INVALID",
        "La fecha de fin no puede ser anterior al próximo vencimiento",
    )


def recurring_inactive() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "RECURRING_INACTIVE",
        "La regla recurrente está pausada",
    )


def account_currency_immutable() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "ACCOUNT_CURRENCY_IMMUTABLE",
        "No podés cambiar la moneda de una cuenta que ya tiene movimientos",
    )


def transfer_currency_mismatch() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "TRANSFER_CURRENCY_MISMATCH",
        "Las cuentas origen y destino deben tener la misma moneda",
    )


def rates_unavailable() -> AppError:
    return AppError(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "RATES_UNAVAILABLE",
        "No pudimos obtener la cotización del dólar en este momento",
    )


def google_auth_not_configured() -> AppError:
    return AppError(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "GOOGLE_AUTH_NOT_CONFIGURED",
        "El inicio de sesión con Google no está configurado en el servidor",
    )


def google_token_invalid() -> AppError:
    return AppError(
        status.HTTP_401_UNAUTHORIZED,
        "GOOGLE_TOKEN_INVALID",
        "No pudimos verificar tu cuenta de Google",
    )


def goal_amount_overflow() -> AppError:
    return AppError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "GOAL_AMOUNT_OVERFLOW",
        "El monto acumulado supera el límite permitido",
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
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content=error_envelope("VALIDATION_ERROR", "Datos inválidos"),
    )


async def http_exception_handler(
    request: Request, exc: StarletteHTTPException
) -> JSONResponse:
    if exc.status_code == status.HTTP_404_NOT_FOUND:
        code, message = "NOT_FOUND", "Recurso no encontrado"
    elif exc.status_code == status.HTTP_405_METHOD_NOT_ALLOWED:
        code, message = "METHOD_NOT_ALLOWED", "Método no permitido"
    else:
        code = f"HTTP_{exc.status_code}"
        message = str(exc.detail) if exc.detail else "Error en la solicitud"
    return JSONResponse(
        status_code=exc.status_code,
        content=error_envelope(code, message),
        headers=exc.headers,
    )


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path, exc_info=exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=error_envelope("INTERNAL_ERROR", "Error interno del servidor"),
    )


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)
    app.add_exception_handler(Exception, unhandled_exception_handler)


__all__: list[str] = [
    "AppError",
    "account_currency_immutable",
    "account_name_taken",
    "account_not_found",
    "budget_already_exists",
    "budget_category_inactive",
    "budget_category_not_expense",
    "budget_identity_immutable",
    "budget_limit_not_positive",
    "budget_not_found",
    "category_name_taken",
    "category_not_found",
    "date_filter_conflict",
    "date_range_invalid",
    "demo_read_only",
    "email_already_registered",
    "error_envelope",
    "goal_amount_negative",
    "goal_amount_overflow",
    "goal_contribution_not_positive",
    "goal_insufficient_funds",
    "goal_not_found",
    "goal_target_not_positive",
    "google_auth_not_configured",
    "google_token_invalid",
    "installment_amount_too_small",
    "installments_expense_only",
    "invalid_credentials",
    "invalid_current_password",
    "rates_unavailable",
    "recurring_end_date_invalid",
    "recurring_inactive",
    "recurring_not_found",
    "register_error_handlers",
    "transaction_account_inactive",
    "transaction_category_inactive",
    "transaction_category_required",
    "transaction_destination_forbidden",
    "transaction_not_found",
    "transaction_type_mismatch",
    "transfer_category_forbidden",
    "transfer_currency_mismatch",
    "transfer_destination_required",
    "transfer_same_account",
    "unauthorized",
    "INVALID_CREDENTIALS_MESSAGE",
]
