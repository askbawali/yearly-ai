"""Backend configuration loaded strictly from environment variables."""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Application settings sourced from environment variables."""

    APP_NAME: str = "YEARLY API"
    APP_VERSION: str = "1.0.0"

    @property
    def gemini_api_key(self) -> str:
        return os.getenv("GEMINI_API_KEY", "").strip()

    @property
    def gemini_model(self) -> str:
        return os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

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
        path = Path(os.getenv("YEARLY_DATA_DIR", str(BASE_DIR / "data")))
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def allowed_extensions(self) -> set[str]:
        return {".csv", ".txt", ".json", ".md"}


settings = Settings()
