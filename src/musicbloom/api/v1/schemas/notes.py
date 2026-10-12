"""Bloom note API schemas."""

from pydantic import BaseModel, Field

from musicbloom.models.notes import NOTE_MAX_LENGTH, TrackNoteItem, TrackNotesResponse

TrackNoteResponse = TrackNoteItem
TrackNotesListResponse = TrackNotesResponse


class TrackNoteBody(BaseModel):
    """Text payload for saving a bloom note."""

    body: str = Field(
        min_length=1,
        max_length=NOTE_MAX_LENGTH,
        description="Bloom note text, up to 280 characters",
    )
