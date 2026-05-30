import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    GITHUB_TOKEN: str = os.getenv("GITHUB_TOKEN", "")
    ANTHROPIC_API_KEY: str = os.getenv("ANTHROPIC_API_KEY", "")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    DEFAULT_API_KEY: str = os.getenv("DEFAULT_API_KEY", "")
    DEFAULT_MODEL: str = os.getenv("DEFAULT_MODEL", "deepseek-v4-pro")
    MAX_DIFF_SIZE: int = int(os.getenv("MAX_DIFF_SIZE", "180000"))
    CORS_ORIGINS: list[str] = os.getenv("CORS_ORIGINS", "*").split(",")
    JWT_SECRET: str = os.getenv("JWT_SECRET", "ai-pr-reviewer-secret-change-me")
    MYSQL_USER: str = os.getenv("MYSQL_USER", "root")
    MYSQL_PASSWORD: str = os.getenv("MYSQL_PASSWORD", "123456")
    HTTP_PROXY: str = os.getenv("HTTP_PROXY", "")


config = Config()
