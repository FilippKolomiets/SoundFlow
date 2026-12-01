from functools import lru_cache
from pathlib import Path
from secrets import token_urlsafe
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(ROOT / ".env", Path(".env")),
        env_prefix="SF_",
        extra="ignore",
        env_ignore_empty=True,
    )

    environment: Literal["development", "production"] = "development"
    database_url: str = "postgresql+asyncpg://soundflow:soundflow@127.0.0.1:5432/soundflow"
    secret: SecretStr = Field(default_factory=lambda: SecretStr(token_urlsafe(48)))
    origins: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ]
    demo_catalog: bool = True
    demo_audio_dir: Path = Path(__file__).resolve().parents[1] / "media"
    jamendo_client_id: SecretStr | None = None
    jamendo_license_paths: set[str] = Field(default_factory=set)
    jamendo_limit: int = Field(default=300, ge=1, le=1000)

    @property
    def secure(self) -> bool:
        return self.environment == "production"

    @model_validator(mode="after")
    def validate_production(self):
        if self.secure and (
            "secret" not in self.model_fields_set
            or len(self.secret.get_secret_value()) < 43
            or not self.origins
            or any(not origin.startswith("https://") or "*" in origin for origin in self.origins)
        ):
            raise ValueError("Production requires a strong SF_SECRET and explicit HTTPS origins")
        if not self.database_url.startswith("postgresql+asyncpg://"):
            raise ValueError("SF_DATABASE_URL must use PostgreSQL with asyncpg")
        return self


@lru_cache
def settings() -> Settings:
    return Settings()
