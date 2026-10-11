"""Bloom note business logic."""

from musicbloom.db.models.track_note import TrackNote
from musicbloom.models.catalog import Track
from musicbloom.models.notes import TrackNoteItem, TrackNotesResponse
from musicbloom.repositories.track_note import TrackNoteRepository
from musicbloom.services.catalog import CatalogService
from musicbloom.services.notes_errors import (
    NoteBodyInvalidError,
    NoteNotFoundError,
    NoteTrackNotFoundError,
)


class NotesService:
    """Manage one bloom note per catalog track for the demo user."""

    def __init__(
        self,
        *,
        user_id: int,
        catalog_service: CatalogService,
        note_repository: TrackNoteRepository,
    ) -> None:
        self._user_id = user_id
        self._catalog_service = catalog_service
        self._notes = note_repository

    def list_notes(self) -> TrackNotesResponse:
        """Return catalog-enriched notes, most recently saved first."""
        records = self._notes.list_for_user(self._user_id)
        items: list[TrackNoteItem] = []
        for record in records:
            track = self._catalog_service.get_track(record.track_id)
            if track is None:
                continue
            items.append(self._to_item(record, track))
        return TrackNotesResponse(items=items)

    def get_note(self, track_id: str) -> TrackNoteItem:
        """Return the note for a catalog track."""
        track = self._require_track(track_id)
        record = self._notes.get_for_user_and_track(
            user_id=self._user_id,
            track_id=track_id,
        )
        if record is None:
            raise NoteNotFoundError("Bloom note was not found")
        return self._to_item(record, track)

    def save_note(self, track_id: str, body: str) -> TrackNoteItem:
        """Create or replace the note for a catalog track."""
        track = self._require_track(track_id)
        normalized = body.strip()
        if not normalized:
            raise NoteBodyInvalidError("Bloom note cannot be blank")

        record = self._notes.upsert(
            user_id=self._user_id,
            track_id=track_id,
            body=normalized,
        )
        return self._to_item(record, track)

    def delete_note(self, track_id: str) -> None:
        """Remove a note. Missing notes are treated as success."""
        self._notes.remove(user_id=self._user_id, track_id=track_id)

    def _require_track(self, track_id: str) -> Track:
        track = self._catalog_service.get_track(track_id)
        if track is None:
            raise NoteTrackNotFoundError(f"Track '{track_id}' was not found")
        return track

    @staticmethod
    def _to_item(record: TrackNote, track: Track) -> TrackNoteItem:
        return TrackNoteItem(
            id=record.id,
            track_id=record.track_id,
            title=track.title,
            artist_name=track.artist_name,
            artwork=track.artwork,
            body=record.body,
            updated_at=record.updated_at,
        )
