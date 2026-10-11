"""Bloom note service errors."""


class NotesServiceError(Exception):
    """Base bloom note service error with an HTTP status code."""

    status_code: int = 400

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


class NoteBodyInvalidError(NotesServiceError):
    """Raised when a bloom note is blank after trimming."""

    status_code = 422


class NoteTrackNotFoundError(NotesServiceError):
    """Raised when a catalog track cannot be resolved for a bloom note."""

    status_code = 404


class NoteNotFoundError(NotesServiceError):
    """Raised when the demo user has no bloom note for a track."""

    status_code = 404
