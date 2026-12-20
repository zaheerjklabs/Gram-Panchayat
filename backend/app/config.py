import os
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "Panchayat Digital Library"
    DATABASE_URL: str = "sqlite:///./library.db"
    SECRET_KEY: str = "panchayat-digital-library-dev-secret-change-in-production-9f8e7d6c"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173,http://127.0.0.1:3000"
    UPLOAD_DIR: str = "uploads"
    PUBLIC_APP_URL: str = "http://localhost:5173"

    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def covers_dir(self) -> str:
        path = os.path.join(self.UPLOAD_DIR, "covers")
        os.makedirs(path, exist_ok=True)
        return path

    @property
    def qrcodes_dir(self) -> str:
        path = os.path.join(self.UPLOAD_DIR, "qrcodes")
        os.makedirs(path, exist_ok=True)
        return path


@lru_cache()
def get_settings() -> Settings:
    return Settings()
