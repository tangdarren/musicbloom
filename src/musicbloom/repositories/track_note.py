"""Bloom note repository."""

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from musicbloom.db.models.track_note import TrackNote


class TrackNoteRepository:
    """Database access for bloom notes."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def get_for_user_and_track(
        self,
        *,
        user_id: int,
        track_id: str,
    ) -> TrackNote | None:
        """Return a note by user and track identifier."""
        return self._db.scalar(
            select(TrackNote).where(
                TrackNote.user_id == user_id,
                TrackNote.track_id == track_id,
            ),
        )

    def list_for_user(self, user_id: int) -> list[TrackNote]:
        """Return notes for a user, most recently saved first."""
        return list(
            self._db.scalars(
                select(TrackNote)
                .where(TrackNote.user_id == user_id)
                .order_by(TrackNote.updated_at.desc(), TrackNote.id.desc()),
            ),
        )

    def upsert(self, *, user_id: int, track_id: str, body: str) -> TrackNote:
        """Create or replace the note for a track."""
        existing = self.get_for_user_and_track(user_id=user_id, track_id=track_id)
        now = datetime.now(UTC)
        if existing is None:
            note = TrackNote(
                user_id=user_id,
                track_id=track_id,
                body=body,
                updated_at=now,
            )
            self._db.add(note)
        else:
            existing.body = body
            existing.updated_at = now
            note = existing
        self._db.flush()
        self._db.refresh(note)
        return note

    def remove(self, *, user_id: int, track_id: str) -> bool:
        """Remove a note. Returns True when a row was deleted."""
        existing = self.get_for_user_and_track(user_id=user_id, track_id=track_id)
        if existing is None:
            return False
        self._db.delete(existing)
        self._db.flush()
        return True
