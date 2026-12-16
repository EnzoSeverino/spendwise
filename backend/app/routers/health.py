import asyncio

from fastapi import APIRouter, Response, status
from sqlalchemy import text

from app.core.db import engine

router = APIRouter()

DB_PING_TIMEOUT_SECONDS = 10.0


async def check_database() -> None:
    """Run a lightweight SELECT 1 against the configured database. Raises on failure."""
    async with engine.connect() as conn:
        await conn.execute(text("SELECT 1"))


@router.get("/health")
async def health(response: Response) -> dict[str, str]:
    try:
        await asyncio.wait_for(check_database(), timeout=DB_PING_TIMEOUT_SECONDS)
    except Exception:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {"status": "error", "database": "error"}
    return {"status": "ok", "database": "ok"}
