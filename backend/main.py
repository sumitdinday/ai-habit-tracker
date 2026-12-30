"""Dedicated Vercel FastAPI entrypoint (project Root Directory: backend)."""

import os

# Keep this deployment independent of the Railway/local full NLP stack.
os.environ["HABIT_REQUIRE_CONFIG"] = "1"
os.environ["HABIT_LIGHTWEIGHT_NLP"] = "1"

from app.main import app  # noqa: E402
