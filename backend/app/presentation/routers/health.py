"""Health check HTTP router."""

import asyncio

from fastapi import APIRouter, Response, status

from app.infrastructure.db.session import check_database

router = APIRouter()

DB_PING_TIMEOUT_SECONDS = 10.0


@router.get("/health")
async def health(response: Response) -> dict[str, str]:
    try:
        await asyncio.wait_for(check_database(), timeout=DB_PING_TIMEOUT_SECONDS)
    except Exception:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {"status": "error", "database": "error"}
    return {"status": "ok", "database": "ok"}
