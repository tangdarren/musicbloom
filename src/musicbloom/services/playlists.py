"""Bloom list business logic."""

from musicbloom.db.models.playlist import Playlist
from musicbloom.db.models.playlist_track import PlaylistTrack
from musicbloom.models.catalog import Track
from musicbloom.models.playlists import (
    PlaylistDetail,
    PlaylistsResponse,
    PlaylistSummary,
    PlaylistTrackItem,
)
from musicbloom.repositories.playlist import PlaylistRepository
from musicbloom.services.catalog import CatalogService
from musicbloom.services.playlists_errors import (
    PlaylistNameInvalidError,
    PlaylistNameTakenError,
    PlaylistNotFoundError,
    PlaylistTrackNotFoundError,
)


class PlaylistsService:
    """Manage named bloom lists for the demo user."""

    def __init__(
        self,
        *,
        user_id: int,
        catalog_service: CatalogService,
        playlist_repository: PlaylistRepository,
    ) -> None:
        self._user_id = user_id
        self._catalog_service = catalog_service
        self._playlists = playlist_repository

    def list_playlists(self) -> PlaylistsResponse:
        """Return bloom lists, newest first."""
        items = [
            self._to_summary(record)
            for record in self._playlists.list_for_user(self._user_id)
        ]
        return PlaylistsResponse(items=items)

    def create_playlist(self, name: str) -> PlaylistDetail:
        """Create a named bloom list. Names are unique per user."""
        normalized = self._normalize_name(name)
        if (
            self._playlists.get_by_name(user_id=self._user_id, name=normalized)
            is not None
        ):
            raise PlaylistNameTakenError(
                f"A bloom list named '{normalized}' already exists",
            )

        record = self._playlists.create(user_id=self._user_id, name=normalized)
        return self._to_detail(record)

    def get_playlist(self, playlist_id: int) -> PlaylistDetail:
        """Return one bloom list with catalog-enriched tracks."""
        record = self._require_playlist(playlist_id)
        return self._to_detail(record)

    def rename_playlist(self, playlist_id: int, name: str) -> PlaylistDetail:
        """Rename a bloom list. Renaming to the current name is allowed."""
        record = self._require_playlist(playlist_id)
        normalized = self._normalize_name(name)
        existing = self._playlists.get_by_name(
            user_id=self._user_id,
            name=normalized,
        )
        if existing is not None and existing.id != record.id:
            raise PlaylistNameTakenError(
                f"A bloom list named '{normalized}' already exists",
            )

        renamed = self._playlists.rename(record, normalized)
        return self._to_detail(renamed)

    def delete_playlist(self, playlist_id: int) -> None:
        """Delete a bloom list and its tracks."""
        record = self._require_playlist(playlist_id)
        self._playlists.delete(record)

    def add_track(self, playlist_id: int, track_id: str) -> PlaylistTrackItem:
        """Append a catalog track. Repeating the request returns the saved row."""
        record = self._require_playlist(playlist_id)
        track = self._catalog_service.get_track(track_id)
        if track is None:
            raise PlaylistTrackNotFoundError(f"Track '{track_id}' was not found")

        entry = self._playlists.add_track(
            playlist_id=record.id,
            user_id=self._user_id,
            track_id=track_id,
        )
        return self._to_track_item(entry, track)

    def remove_track(self, playlist_id: int, track_id: str) -> None:
        """Remove a track. Missing tracks are treated as success."""
        self._require_playlist(playlist_id)
        self._playlists.remove_track(playlist_id=playlist_id, track_id=track_id)

    def _require_playlist(self, playlist_id: int) -> Playlist:
        record = self._playlists.get_for_user(
            user_id=self._user_id,
            playlist_id=playlist_id,
        )
        if record is None:
            raise PlaylistNotFoundError("Bloom list was not found")
        return record

    def _to_summary(self, record: Playlist) -> PlaylistSummary:
        return PlaylistSummary(
            id=record.id,
            name=record.name,
            track_count=self._playlists.count_tracks(record.id),
            created_at=record.created_at,
            updated_at=record.updated_at,
        )

    def _to_detail(self, record: Playlist) -> PlaylistDetail:
        return PlaylistDetail(
            id=record.id,
            name=record.name,
            tracks=self._enriched_tracks(record.id),
            created_at=record.created_at,
            updated_at=record.updated_at,
        )

    def _enriched_tracks(self, playlist_id: int) -> list[PlaylistTrackItem]:
        items: list[PlaylistTrackItem] = []
        for record in self._playlists.list_tracks(playlist_id):
            track = self._catalog_service.get_track(record.track_id)
            if track is None:
                continue
            items.append(self._to_track_item(record, track))
        return items

    @staticmethod
    def _to_track_item(record: PlaylistTrack, track: Track) -> PlaylistTrackItem:
        return PlaylistTrackItem(
            id=record.id,
            track_id=record.track_id,
            title=track.title,
            artist_name=track.artist_name,
            artwork=track.artwork,
            duration_ms=track.duration_ms,
            playable_in_demo_mode=track.playable_in_demo_mode,
            position=record.position,
        )

    @staticmethod
    def _normalize_name(name: str) -> str:
        normalized = name.strip()
        if not normalized:
            raise PlaylistNameInvalidError("Bloom list name cannot be blank")
        return normalized
