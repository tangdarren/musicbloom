"""Bloom note exception handlers."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from musicbloom.services.notes_errors import NotesServiceError


def register_notes_exception_handlers(app: FastAPI) -> None:
    """Register HTTP handlers for bloom note service errors."""

    @app.exception_handler(NotesServiceError)
    async def handle_notes_service_error(
        _request: Request,
        exc: NotesServiceError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.message},
        )
