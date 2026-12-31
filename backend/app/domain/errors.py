"""Domain error contract: pure exceptions carrying status code, code, and message."""

from http import HTTPStatus

INVALID_CREDENTIALS_MESSAGE = "Email o contraseña incorrectos"


class AppError(Exception):
    """Domain/application error carrying a machine-readable code and a user-facing message."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = int(status_code)
        self.code = code
        self.message = message


def email_already_registered() -> AppError:
    return AppError(
        HTTPStatus.CONFLICT,
        "EMAIL_ALREADY_REGISTERED",
        "Ese email ya está registrado",
    )


def account_not_found() -> AppError:
    return AppError(HTTPStatus.NOT_FOUND, "ACCOUNT_NOT_FOUND", "La cuenta no existe")


def account_name_taken() -> AppError:
    return AppError(
        HTTPStatus.CONFLICT,
        "ACCOUNT_NAME_TAKEN",
        "Ya existe una cuenta activa con ese nombre",
    )


def category_not_found() -> AppError:
    return AppError(HTTPStatus.NOT_FOUND, "CATEGORY_NOT_FOUND", "La categoría no existe")


def category_name_taken() -> AppError:
    return AppError(
        HTTPStatus.CONFLICT,
        "CATEGORY_NAME_TAKEN",
        "Ya existe una categoría activa con ese nombre para ese tipo",
    )


def transaction_not_found() -> AppError:
    return AppError(HTTPStatus.NOT_FOUND, "TRANSACTION_NOT_FOUND", "El movimiento no existe")


def transaction_type_mismatch() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "TRANSACTION_TYPE_MISMATCH",
        "La categoría elegida no corresponde al tipo de movimiento",
    )


def transaction_account_inactive() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "TRANSACTION_ACCOUNT_INACTIVE",
        "La cuenta está archivada y no admite movimientos",
    )


def transaction_category_inactive() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "TRANSACTION_CATEGORY_INACTIVE",
        "La categoría está archivada y no admite movimientos",
    )


def transaction_category_required() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "TRANSACTION_CATEGORY_REQUIRED",
        "Seleccioná una categoría para el movimiento",
    )


def transfer_same_account() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "TRANSFER_SAME_ACCOUNT",
        "La cuenta de origen y destino deben ser distintas",
    )


def transfer_destination_required() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "TRANSFER_DESTINATION_REQUIRED",
        "Seleccioná una cuenta de destino para la transferencia",
    )


def transfer_category_forbidden() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "TRANSFER_CATEGORY_FORBIDDEN",
        "Las transferencias no llevan categoría",
    )


def transaction_destination_forbidden() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "TRANSACTION_DESTINATION_FORBIDDEN",
        "Solo las transferencias tienen cuenta de destino",
    )


def budget_not_found() -> AppError:
    return AppError(HTTPStatus.NOT_FOUND, "BUDGET_NOT_FOUND", "El presupuesto no existe")


def budget_category_not_expense() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "BUDGET_CATEGORY_NOT_EXPENSE",
        "Solo se pueden presupuestar categorías de gasto",
    )


def budget_category_inactive() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "BUDGET_CATEGORY_INACTIVE",
        "La categoría está archivada y no admite presupuestos",
    )


def budget_limit_not_positive() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "BUDGET_LIMIT_NOT_POSITIVE",
        "El límite debe ser mayor a cero",
    )


def budget_already_exists() -> AppError:
    return AppError(
        HTTPStatus.CONFLICT,
        "BUDGET_ALREADY_EXISTS",
        "Ya existe un presupuesto para esa categoría en ese mes",
    )


def budget_identity_immutable() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "BUDGET_IDENTITY_IMMUTABLE",
        "Un presupuesto no puede cambiar de categoría ni de mes",
    )


def date_filter_conflict() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "DATE_FILTER_CONFLICT",
        "No se puede combinar el filtro de mes con un rango de fechas",
    )


def date_range_invalid() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "DATE_RANGE_INVALID",
        "La fecha inicial no puede ser posterior a la final",
    )


def invalid_credentials() -> AppError:
    return AppError(
        HTTPStatus.UNAUTHORIZED,
        "INVALID_CREDENTIALS",
        INVALID_CREDENTIALS_MESSAGE,
    )


def invalid_current_password() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "INVALID_CURRENT_PASSWORD",
        "La contraseña actual es incorrecta",
    )


def unauthorized() -> AppError:
    return AppError(HTTPStatus.UNAUTHORIZED, "UNAUTHORIZED", "No autorizado")


def demo_read_only() -> AppError:
    return AppError(
        HTTPStatus.FORBIDDEN, "DEMO_READ_ONLY", "La cuenta demo es de solo lectura"
    )


def goal_not_found() -> AppError:
    return AppError(HTTPStatus.NOT_FOUND, "GOAL_NOT_FOUND", "La meta de ahorro no existe")


def goal_target_not_positive() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "GOAL_TARGET_NOT_POSITIVE",
        "El monto objetivo debe ser mayor a cero",
    )


def goal_amount_negative() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "GOAL_AMOUNT_NEGATIVE",
        "El monto acumulado no puede ser negativo",
    )


def goal_contribution_not_positive() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "GOAL_CONTRIBUTION_NOT_POSITIVE",
        "El monto debe ser mayor a cero",
    )


def goal_insufficient_funds() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "GOAL_INSUFFICIENT_FUNDS",
        "No podés retirar más de lo acumulado en la meta",
    )


def installments_expense_only() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "INSTALLMENTS_EXPENSE_ONLY",
        "Las cuotas solo se aplican a gastos",
    )


def installment_amount_too_small() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "INSTALLMENT_AMOUNT_TOO_SMALL",
        "El monto por cuota debe ser mayor a cero",
    )


def recurring_not_found() -> AppError:
    return AppError(HTTPStatus.NOT_FOUND, "RECURRING_NOT_FOUND", "La regla recurrente no existe")


def recurring_end_date_invalid() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "RECURRING_END_DATE_INVALID",
        "La fecha de fin no puede ser anterior al próximo vencimiento",
    )


def recurring_inactive() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "RECURRING_INACTIVE",
        "La regla recurrente está pausada",
    )


def account_currency_immutable() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "ACCOUNT_CURRENCY_IMMUTABLE",
        "No podés cambiar la moneda de una cuenta que ya tiene movimientos",
    )


def transfer_currency_mismatch() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "TRANSFER_CURRENCY_MISMATCH",
        "Las cuentas origen y destino deben tener la misma moneda",
    )


def rates_unavailable() -> AppError:
    return AppError(
        HTTPStatus.SERVICE_UNAVAILABLE,
        "RATES_UNAVAILABLE",
        "No pudimos obtener la cotización del dólar en este momento",
    )


def google_auth_not_configured() -> AppError:
    return AppError(
        HTTPStatus.SERVICE_UNAVAILABLE,
        "GOOGLE_AUTH_NOT_CONFIGURED",
        "El inicio de sesión con Google no está configurado en el servidor",
    )


def google_token_invalid() -> AppError:
    return AppError(
        HTTPStatus.UNAUTHORIZED,
        "GOOGLE_TOKEN_INVALID",
        "No pudimos verificar tu cuenta de Google",
    )


def goal_amount_overflow() -> AppError:
    return AppError(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "GOAL_AMOUNT_OVERFLOW",
        "El monto acumulado supera el límite permitido",
    )
