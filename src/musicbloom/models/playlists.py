"""Domain models for bloom lists (saved playlists)."""

from datetime import datetime

from pydantic import BaseModel, Field

from musicbloom.models.catalog import TrackArtwork


class PlaylistTrackItem(BaseModel):
    """A catalog track saved inside a bloom list."""

    id: int = Field(description="Playlist track record identifier")
    track_id: str = Field(description="Catalog track identifier")
    title: str = Field(description="Track title")
    artist_name: str = Field(description="Track artist name")
    artwork: TrackArtwork = Field(description="Track artwork")
    duration_ms: int = Field(ge=0, description="Track duration in milliseconds")
    playable_in_demo_mode: bool = Field(
        description="Whether the track can be played in demo mode",
    )
    position: int = Field(ge=0, description="Zero-based order within the bloom list")


class PlaylistSummary(BaseModel):
    """Bloom list without its track payload."""

    id: int = Field(description="Bloom list identifier")
    name: str = Field(min_length=1, max_length=80, description="Bloom list name")
    track_count: int = Field(ge=0, description="Number of saved tracks")
    created_at: datetime = Field(description="UTC timestamp when the list was created")
    updated_at: datetime = Field(description="UTC timestamp when the list was updated")


class PlaylistDetail(BaseModel):
    """Bloom list with catalog-enriched tracks in saved order."""

    id: int = Field(description="Bloom list identifier")
    name: str = Field(min_length=1, max_length=80, description="Bloom list name")
    tracks: list[PlaylistTrackItem] = Field(
        default_factory=list,
        description="Tracks in saved order",
    )
    created_at: datetime = Field(description="UTC timestamp when the list was created")
    updated_at: datetime = Field(description="UTC timestamp when the list was updated")


class PlaylistsResponse(BaseModel):
    """Bloom lists for the current demo user."""

    items: list[PlaylistSummary] = Field(
        default_factory=list,
        description="Bloom lists ordered newest first",
    )
