"""Bloom list exception handlers."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from musicbloom.services.playlists_errors import PlaylistsServiceError


def register_playlists_exception_handlers(app: FastAPI) -> None:
    """Register HTTP handlers for bloom list service errors."""

    @app.exception_handler(PlaylistsServiceError)
    async def handle_playlists_service_error(
        _request: Request,
        exc: PlaylistsServiceError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.message},
        )
