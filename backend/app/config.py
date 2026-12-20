from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(str(ROOT / ".env"),), extra="ignore")
    database_url: str = f"sqlite:///{ROOT / 'billsach.db'}"
    jwt_secret: str = "dev-only-change-me"
    jwt_hours: int = 24
    admin_email: str = "admin@billsach.local"
    admin_password: str = "change-me-admin"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-flash-latest"
    gemini_fallback_model: str = "gemini-flash-lite-latest"  # tried when the main model is busy (503/429)
    max_upload_mb: int = 5
    rate_limit_per_min: int = 60
    cors_origins: str = "http://localhost:5173"

settings = Settings()
