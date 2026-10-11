"""Domain models for bloom notes."""

from datetime import datetime

from pydantic import BaseModel, Field

from musicbloom.models.catalog import TrackArtwork

NOTE_MAX_LENGTH = 280


class TrackNoteItem(BaseModel):
    """A catalog-enriched bloom note."""

    id: int = Field(description="Bloom note record identifier")
    track_id: str = Field(description="Catalog track identifier")
    title: str = Field(description="Track title")
    artist_name: str = Field(description="Track artist name")
    artwork: TrackArtwork = Field(description="Track artwork")
    body: str = Field(description="Bloom note text")
    updated_at: datetime = Field(description="UTC timestamp when the note was saved")


class TrackNotesResponse(BaseModel):
    """Bloom notes for the current demo user."""

    items: list[TrackNoteItem] = Field(
        default_factory=list,
        description="Bloom notes ordered by most recently saved",
    )
