import asyncio
import json
import urllib.parse
import urllib.request
from dataclasses import dataclass

from app.application.demo_seed import DEMO_EMAIL
from app.core.config import settings
from app.domain.errors import google_auth_not_configured, google_token_invalid

GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"


@dataclass(frozen=True)
class GoogleIdentity:
    sub: str
    email: str
    full_name: str
    avatar_url: str | None


def _verify_google_id_token_sync(credential: str) -> dict[str, object]:
    query = urllib.parse.urlencode({"id_token": credential})
    req = urllib.request.Request(
        f"{GOOGLE_TOKENINFO_URL}?{query}",
        headers={
            "User-Agent": "SpendWise/2.0",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=5.0) as response:
        raw = response.read().decode("utf-8")
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError("Respuesta inválida de Google")
    return data


async def verify_google_credential(credential: str) -> GoogleIdentity:
    if not settings.google_client_id:
        raise google_auth_not_configured()

    try:
        data = await asyncio.to_thread(_verify_google_id_token_sync, credential)
    except Exception:
        raise google_token_invalid() from None

    if data.get("aud") != settings.google_client_id:
        raise google_token_invalid()
    if data.get("iss") not in ("https://accounts.google.com", "accounts.google.com"):
        raise google_token_invalid()
    if data.get("email_verified") not in (True, "true"):
        raise google_token_invalid()

    sub = data.get("sub")
    email = data.get("email")
    if not isinstance(sub, str) or not sub.strip() or not isinstance(email, str):
        raise google_token_invalid()
    normalized_email = email.strip().lower()
    if not normalized_email or normalized_email == DEMO_EMAIL:
        raise google_token_invalid()

    raw_name = data.get("name")
    full_name = (
        raw_name.strip()[:100]
        if isinstance(raw_name, str) and raw_name.strip()
        else normalized_email.split("@")[0][:100]
    )

    raw_picture = data.get("picture")
    avatar_url: str | None = None
    if (
        isinstance(raw_picture, str)
        and raw_picture.startswith("https://")
        and len(raw_picture) <= 2048
        and not any(c.isspace() for c in raw_picture)
    ):
        avatar_url = raw_picture

    return GoogleIdentity(
        sub=sub.strip(),
        email=normalized_email,
        full_name=full_name,
        avatar_url=avatar_url,
    )
