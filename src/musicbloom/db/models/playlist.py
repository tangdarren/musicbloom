"""Bloom list database entity."""

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from musicbloom.db.base import Base, TimestampMixin


class Playlist(Base, TimestampMixin):
    """Named playlist of catalog tracks for a demo user."""

    __tablename__ = "playlists"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "name",
            name="uq_playlists_user_name",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("user_profiles.id", ondelete="CASCADE"),
        index=True,
    )
    name: Mapped[str] = mapped_column(String(80), nullable=False)
