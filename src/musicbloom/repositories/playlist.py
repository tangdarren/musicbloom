"""Bloom list repository."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from musicbloom.db.models.playlist import Playlist
from musicbloom.db.models.playlist_track import PlaylistTrack


class PlaylistRepository:
    """Database access for bloom lists and their tracks."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def list_for_user(self, user_id: int) -> list[Playlist]:
        """Return bloom lists for a user, newest first."""
        return list(
            self._db.scalars(
                select(Playlist)
                .where(Playlist.user_id == user_id)
                .order_by(Playlist.created_at.desc(), Playlist.id.desc()),
            ),
        )

    def get_for_user(self, *, user_id: int, playlist_id: int) -> Playlist | None:
        """Return one bloom list owned by the user."""
        return self._db.scalar(
            select(Playlist).where(
                Playlist.user_id == user_id,
                Playlist.id == playlist_id,
            ),
        )

    def get_by_name(self, *, user_id: int, name: str) -> Playlist | None:
        """Return a user's bloom list with this exact name."""
        return self._db.scalar(
            select(Playlist).where(
                Playlist.user_id == user_id,
                Playlist.name == name,
            ),
        )

    def create(self, *, user_id: int, name: str) -> Playlist:
        """Insert a bloom list and return the persisted row."""
        playlist = Playlist(user_id=user_id, name=name)
        self._db.add(playlist)
        self._db.flush()
        self._db.refresh(playlist)
        return playlist

    def rename(self, playlist: Playlist, name: str) -> Playlist:
        """Update a bloom list name."""
        playlist.name = name
        self._db.flush()
        self._db.refresh(playlist)
        return playlist

    def delete(self, playlist: Playlist) -> None:
        """Delete a bloom list and its track rows."""
        for track in self.list_tracks(playlist.id):
            self._db.delete(track)
        self._db.delete(playlist)
        self._db.flush()

    def list_tracks(self, playlist_id: int) -> list[PlaylistTrack]:
        """Return tracks for a bloom list in saved order."""
        return list(
            self._db.scalars(
                select(PlaylistTrack)
                .where(PlaylistTrack.playlist_id == playlist_id)
                .order_by(PlaylistTrack.position.asc(), PlaylistTrack.id.asc()),
            ),
        )

    def count_tracks(self, playlist_id: int) -> int:
        """Return how many tracks are saved on a bloom list."""
        return len(self.list_tracks(playlist_id))

    def get_track(self, *, playlist_id: int, track_id: str) -> PlaylistTrack | None:
        """Return a saved track row for a bloom list."""
        return self._db.scalar(
            select(PlaylistTrack).where(
                PlaylistTrack.playlist_id == playlist_id,
                PlaylistTrack.track_id == track_id,
            ),
        )

    def add_track(
        self,
        *,
        playlist_id: int,
        user_id: int,
        track_id: str,
    ) -> PlaylistTrack:
        """Append a track when missing; return the existing row otherwise."""
        existing = self.get_track(playlist_id=playlist_id, track_id=track_id)
        if existing is not None:
            return existing

        entry = PlaylistTrack(
            playlist_id=playlist_id,
            user_id=user_id,
            track_id=track_id,
            position=self._next_position(playlist_id),
        )
        self._db.add(entry)
        self._db.flush()
        self._db.refresh(entry)
        return entry

    def remove_track(self, *, playlist_id: int, track_id: str) -> bool:
        """Remove a track. Returns True when a row was deleted."""
        existing = self.get_track(playlist_id=playlist_id, track_id=track_id)
        if existing is None:
            return False
        self._db.delete(existing)
        self._db.flush()
        return True

    def _next_position(self, playlist_id: int) -> int:
        current = self._db.scalar(
            select(func.max(PlaylistTrack.position)).where(
                PlaylistTrack.playlist_id == playlist_id,
            ),
        )
        if current is None:
            return 0
        return int(current) + 1
