"""Bloom list API schemas."""

from pydantic import BaseModel, Field

from musicbloom.models.playlists import (
    PlaylistDetail,
    PlaylistsResponse,
    PlaylistTrackItem,
)

PlaylistTrackResponse = PlaylistTrackItem
PlaylistDetailResponse = PlaylistDetail
PlaylistsListResponse = PlaylistsResponse


class PlaylistNameBody(BaseModel):
    """Name payload for creating or renaming a bloom list."""

    name: str = Field(
        min_length=1,
        max_length=80,
        description="Bloom list name",
    )


class AddPlaylistTrackBody(BaseModel):
    """Track payload for adding a catalog track to a bloom list."""

    track_id: str = Field(
        min_length=1,
        max_length=64,
        description="Catalog track identifier",
    )
