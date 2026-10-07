"""Bloom note database entity."""

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from musicbloom.db.base import Base, TimestampMixin


class TrackNote(Base, TimestampMixin):
    """One personal note for a catalog track."""

    __tablename__ = "track_notes"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "track_id",
            name="uq_track_notes_user_track",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("user_profiles.id", ondelete="CASCADE"),
        index=True,
    )
    track_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    body: Mapped[str] = mapped_column(String(280), nullable=False)
