import logging
import os
import secrets
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .config import get_settings
from .database import engine
from .errors import AppError
from .immutability import install_sqlite_immutability_triggers
from .models import Base
from .routers import analytics, calendar, data, entries, productivity, tags

# Only route and status are logged. Journal contents and request bodies are never logged.
logging.basicConfig(level=logging.WARNING)
logger = logging.getLogger("moodtracer")

settings = get_settings()

OPEN_PATHS = ("/", "/health", "/docs", "/redoc", "/openapi.json")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.is_sqlite:
        # Local development convenience. PostgreSQL (Supabase) uses supabase/migrations SQL.
        Base.metadata.create_all(bind=engine)
        install_sqlite_immutability_triggers(engine)
    yield


def create_app() -> FastAPI:
    # In the offline (on-device) build the backend runs in-process; drop the
    # docs/OpenAPI routes there to save memory and startup work. Web builds keep them.
    offline = bool(os.environ.get("MOODTRACER_DATA_DIR"))
    app = FastAPI(
        title="Moodtracer API",
        description="Personal single-user mood tracker. Ten mood levels, calendars, statistics and journal.",
        version="1.0.0",
        lifespan=lifespan,
        docs_url=None if offline else "/docs",
        redoc_url=None if offline else "/redoc",
        openapi_url=None if offline else "/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-App-Token"],
    )

    @app.middleware("http")
    async def optional_token_gate(request: Request, call_next):
        """Optional shared-secret gate (APP_ACCESS_TOKEN). No accounts, no sessions."""
        if settings.app_access_token and request.method != "OPTIONS" and request.url.path not in OPEN_PATHS:
            supplied = request.headers.get("x-app-token", "")
            if not secrets.compare_digest(supplied.encode(), settings.app_access_token.encode()):
                return JSONResponse({"detail": "Missing or invalid app token"}, status_code=401)
        return await call_next(request)

    @app.exception_handler(AppError)
    async def app_error_handler(_: Request, exc: AppError):
        return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)

    @app.exception_handler(Exception)
    async def unhandled_error_handler(request: Request, exc: Exception):
        # Never send database errors or stack traces to the client.
        logger.error("Unhandled error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
        return JSONResponse({"detail": "Internal server error"}, status_code=500)

    app.include_router(entries.router)
    app.include_router(productivity.router)
    app.include_router(calendar.router)
    app.include_router(analytics.router)
    app.include_router(tags.router)
    app.include_router(data.router)

    @app.get("/health", tags=["health"])
    def health():
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
        except Exception:
            logger.warning("Health check failed: database unreachable")
            return JSONResponse({"status": "unavailable", "database": "unavailable"}, status_code=503)
        return {"status": "ok", "database": "ok"}

    @app.get("/", include_in_schema=False)
    def root():
        payload = {"name": "Moodtracer API", "version": "1.0.0", "health": "/health"}
        if not offline:
            payload["docs"] = "/docs"
        return payload

    return app


app = create_app()
