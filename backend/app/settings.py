"""Deployment settings; fail closed for the new serverless backend."""

import os
from urllib.parse import urlsplit


def strict_deployment() -> bool:
    return os.environ.get("HABIT_REQUIRE_CONFIG") == "1" or os.environ.get("VERCEL") == "1"


def secret_key() -> str:
    key = os.environ.get("SECRET_KEY")
    if strict_deployment() and (
        not key or len(key) < 32 or key in {"secret123", "your_secret_key_here"}
    ):
        raise RuntimeError("Configure a strong SECRET_KEY for the serverless backend.")
    return key or "secret123"


def mongo_url() -> str | None:
    if strict_deployment():
        url = os.environ.get("MONGO_URL")
        if not url or not url.startswith("mongodb+srv://"):
            raise RuntimeError("Configure the private Atlas MONGO_URL for the serverless backend.")
        return url
    return (
        os.environ.get("MONGO_URL")
        or os.environ.get("MONGODB_URL")
        or os.environ.get("DATABASE_URL")
    )


def allowed_origins() -> list[str]:
    raw = os.environ.get("ALLOWED_ORIGINS", "")
    origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
    if strict_deployment():
        if not origins:
            raise RuntimeError("Configure exact frontend ALLOWED_ORIGINS for the serverless backend.")
        for origin in origins:
            parsed = urlsplit(origin)
            if (parsed.scheme != "https" or not parsed.hostname or parsed.username
                    or parsed.password or parsed.path or parsed.query or parsed.fragment
                    or "*" in origin):
                raise RuntimeError("ALLOWED_ORIGINS must contain exact HTTPS origins, never wildcards.")
    return origins or ["*"]
