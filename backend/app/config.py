"""Backend configuration loaded strictly from environment variables."""

from __future__ import annotations

import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

_RUNTIME_FALLBACK_SECRET = secrets.token_hex(32)


class Settings:
    """Application settings sourced from environment variables."""

    APP_NAME: str = "YEARLY API"
    APP_VERSION: str = "1.0.0"

    @property
    def gemini_api_key(self) -> str:
        return os.getenv("GEMINI_API_KEY", "").strip()

    @property
    def gemini_model(self) -> str:
        return os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"

    @property
    def cors_origins(self) -> list[str]:
        raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
        return [o.strip() for o in raw.split(",") if o.strip()]

    @property
    def max_file_size_bytes(self) -> int:
        mb = float(os.getenv("MAX_FILE_SIZE_MB", "10"))
        return int(mb * 1024 * 1024)

    @property
    def data_dir(self) -> Path:
        default_dir = "/tmp/yearly_data" if os.getenv("VERCEL") else str(BASE_DIR / "data")
        path = Path(os.getenv("YEARLY_DATA_DIR", default_dir))
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def allowed_extensions(self) -> set[str]:
        return {".csv", ".txt", ".json", ".md"}

    @property
    def login_username(self) -> str:
        return os.getenv("APP_LOGIN_USER", "admin").strip() or "admin"

    @property
    def login_password(self) -> str:
        return os.getenv("APP_LOGIN_PASS", "admin").strip() or "admin"

    @property
    def auth_secret(self) -> str:
        return os.getenv("AUTH_SECRET", "").strip() or _RUNTIME_FALLBACK_SECRET


settings = Settings()
