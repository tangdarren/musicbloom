"""Bloom list routes."""

from fastapi import APIRouter, Response, status

from musicbloom.api.v1.schemas.playlists import (
    AddPlaylistTrackBody,
    PlaylistDetailResponse,
    PlaylistNameBody,
    PlaylistsListResponse,
    PlaylistTrackResponse,
)
from musicbloom.dependencies import PlaylistsServiceDep

router = APIRouter(tags=["playlists"])


@router.get(
    "/playlists",
    response_model=PlaylistsListResponse,
    summary="List bloom lists",
    description="Return the current demo user's bloom lists, newest first.",
)
def list_playlists(
    playlists_service: PlaylistsServiceDep,
) -> PlaylistsListResponse:
    """Return the current user's bloom lists."""
    return playlists_service.list_playlists()


@router.post(
    "/playlists",
    response_model=PlaylistDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a bloom list",
    description="Create an empty named bloom list for the current demo user.",
)
def create_playlist(
    body: PlaylistNameBody,
    playlists_service: PlaylistsServiceDep,
) -> PlaylistDetailResponse:
    """Create a bloom list."""
    return playlists_service.create_playlist(body.name)


@router.get(
    "/playlists/{playlist_id}",
    response_model=PlaylistDetailResponse,
    summary="Get a bloom list",
    description="Return one bloom list with catalog tracks in saved order.",
)
def get_playlist(
    playlist_id: int,
    playlists_service: PlaylistsServiceDep,
) -> PlaylistDetailResponse:
    """Return one bloom list."""
    return playlists_service.get_playlist(playlist_id)


@router.put(
    "/playlists/{playlist_id}",
    response_model=PlaylistDetailResponse,
    summary="Rename a bloom list",
    description="Rename a bloom list. Repeating the current name is safe.",
)
def rename_playlist(
    playlist_id: int,
    body: PlaylistNameBody,
    playlists_service: PlaylistsServiceDep,
) -> PlaylistDetailResponse:
    """Rename a bloom list."""
    return playlists_service.rename_playlist(playlist_id, body.name)


@router.delete(
    "/playlists/{playlist_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a bloom list",
    description="Delete a bloom list and every track saved on it.",
)
def delete_playlist(
    playlist_id: int,
    playlists_service: PlaylistsServiceDep,
) -> Response:
    """Delete a bloom list."""
    playlists_service.delete_playlist(playlist_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/playlists/{playlist_id}/tracks",
    response_model=PlaylistTrackResponse,
    summary="Add a track to a bloom list",
    description=(
        "Append a demo catalog track to a bloom list. Repeating the request "
        "returns the existing entry."
    ),
)
def add_playlist_track(
    playlist_id: int,
    body: AddPlaylistTrackBody,
    playlists_service: PlaylistsServiceDep,
) -> PlaylistTrackResponse:
    """Add a catalog track to a bloom list."""
    return playlists_service.add_track(playlist_id, body.track_id)


@router.delete(
    "/playlists/{playlist_id}/tracks/{track_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a track from a bloom list",
    description=(
        "Remove a track from a bloom list. Repeating the request is safe when "
        "the track is already gone."
    ),
)
def remove_playlist_track(
    playlist_id: int,
    track_id: str,
    playlists_service: PlaylistsServiceDep,
) -> Response:
    """Remove a track from a bloom list."""
    playlists_service.remove_track(playlist_id, track_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
