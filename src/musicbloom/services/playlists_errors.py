"""Bloom list service errors."""


class PlaylistsServiceError(Exception):
    """Base bloom list service error with an HTTP status code."""

    status_code: int = 400

    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


class PlaylistNameInvalidError(PlaylistsServiceError):
    """Raised when a bloom list name is blank after trimming."""

    status_code = 422


class PlaylistNameTakenError(PlaylistsServiceError):
    """Raised when the demo user already has a bloom list with this name."""

    status_code = 409


class PlaylistNotFoundError(PlaylistsServiceError):
    """Raised when a bloom list is missing for the demo user."""

    status_code = 404


class PlaylistTrackNotFoundError(PlaylistsServiceError):
    """Raised when a catalog track cannot be added to a bloom list."""

    status_code = 404
