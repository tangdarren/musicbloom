"""Add bloom note storage."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "007_track_notes"
down_revision: str | None = "006_playlists"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "track_notes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("track_id", sa.String(length=64), nullable=False),
        sa.Column("body", sa.String(length=280), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["user_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "track_id", name="uq_track_notes_user_track"),
    )
    op.create_index("ix_track_notes_user_id", "track_notes", ["user_id"])
    op.create_index("ix_track_notes_track_id", "track_notes", ["track_id"])


def downgrade() -> None:
    op.drop_index("ix_track_notes_track_id", table_name="track_notes")
    op.drop_index("ix_track_notes_user_id", table_name="track_notes")
    op.drop_table("track_notes")
