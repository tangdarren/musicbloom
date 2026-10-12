"""Bloom note routes."""

from fastapi import APIRouter, Response, status

from musicbloom.api.v1.schemas.notes import (
    TrackNoteBody,
    TrackNoteResponse,
    TrackNotesListResponse,
)
from musicbloom.dependencies import NotesServiceDep

router = APIRouter(tags=["notes"])


@router.get(
    "/notes",
    response_model=TrackNotesListResponse,
    summary="List bloom notes",
    description=(
        "Return bloom notes for the current demo user, most recently saved first."
    ),
)
def list_notes(notes_service: NotesServiceDep) -> TrackNotesListResponse:
    """Return the current user's bloom notes."""
    return notes_service.list_notes()


@router.get(
    "/notes/{track_id}",
    response_model=TrackNoteResponse,
    summary="Get a bloom note",
    description="Return the bloom note saved for one demo catalog track.",
)
def get_note(track_id: str, notes_service: NotesServiceDep) -> TrackNoteResponse:
    """Return one bloom note for the current demo user."""
    return notes_service.get_note(track_id)


@router.put(
    "/notes/{track_id}",
    response_model=TrackNoteResponse,
    summary="Save a bloom note",
    description=(
        "Create or replace the bloom note for a demo catalog track. "
        "Blank notes are rejected."
    ),
)
def save_note(
    track_id: str,
    body: TrackNoteBody,
    notes_service: NotesServiceDep,
) -> TrackNoteResponse:
    """Save a bloom note for the current demo user."""
    return notes_service.save_note(track_id, body.body)


@router.delete(
    "/notes/{track_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a bloom note",
    description=(
        "Remove the bloom note for a track. Repeating the request is safe when "
        "no note is saved."
    ),
)
def delete_note(track_id: str, notes_service: NotesServiceDep) -> Response:
    """Remove a bloom note for the current demo user."""
    notes_service.delete_note(track_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
