"""Tests for bloom notes API."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from musicbloom.db.init import get_demo_user
from musicbloom.repositories.track_note import TrackNoteRepository

TRACK_ID = "demo-track-001"
OTHER_TRACK_ID = "demo-track-002"


def test_list_notes_empty(client: TestClient) -> None:
    response = client.get("/api/v1/notes")

    assert response.status_code == 200
    assert response.json() == {"items": []}


def test_list_notes_skips_unknown_tracks(
    client: TestClient,
    db_session: Session,
) -> None:
    user = get_demo_user(db_session)
    TrackNoteRepository(db_session).upsert(
        user_id=user.id,
        track_id="missing-track",
        body="Orphan note",
    )
    client.put(f"/api/v1/notes/{TRACK_ID}", json={"body": "Kept"})

    response = client.get("/api/v1/notes")

    assert response.status_code == 200
    items = response.json()["items"]
    assert [item["track_id"] for item in items] == [TRACK_ID]


def test_save_note_returns_enriched_track(client: TestClient) -> None:
    response = client.put(
        f"/api/v1/notes/{TRACK_ID}",
        json={"body": "  First light in the greenhouse.  "},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["track_id"] == TRACK_ID
    assert payload["title"] == "Morning Dew Waltz"
    assert payload["artist_name"] == "Petal & Pine"
    assert payload["body"] == "First light in the greenhouse."
    assert payload["artwork"]["local_path"]
    assert "updated_at" in payload

    fetched = client.get(f"/api/v1/notes/{TRACK_ID}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == payload["id"]
    assert fetched.json()["body"] == payload["body"]


def test_save_note_replaces_existing_text(client: TestClient) -> None:
    first = client.put(
        f"/api/v1/notes/{TRACK_ID}",
        json={"body": "First draft"},
    )
    second = client.put(
        f"/api/v1/notes/{TRACK_ID}",
        json={"body": "Revised after another listen"},
    )

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["id"] == second.json()["id"]
    assert second.json()["body"] == "Revised after another listen"
    assert len(client.get("/api/v1/notes").json()["items"]) == 1


def test_notes_are_listed_most_recently_saved_first(client: TestClient) -> None:
    client.put(f"/api/v1/notes/{TRACK_ID}", json={"body": "Older note"})
    client.put(f"/api/v1/notes/{OTHER_TRACK_ID}", json={"body": "Newer note"})
    client.put(f"/api/v1/notes/{TRACK_ID}", json={"body": "Touched again"})

    items = client.get("/api/v1/notes").json()["items"]
    assert [item["track_id"] for item in items] == [TRACK_ID, OTHER_TRACK_ID]
    assert items[0]["body"] == "Touched again"


def test_get_missing_note_returns_404(client: TestClient) -> None:
    response = client.get(f"/api/v1/notes/{TRACK_ID}")

    assert response.status_code == 404
    assert response.json()["detail"] == "Bloom note was not found"


def test_save_unknown_track_returns_404(client: TestClient) -> None:
    response = client.put("/api/v1/notes/missing-track", json={"body": "Hello"})

    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_get_unknown_track_returns_404(client: TestClient) -> None:
    response = client.get("/api/v1/notes/missing-track")

    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_blank_note_returns_422(client: TestClient) -> None:
    response = client.put(f"/api/v1/notes/{TRACK_ID}", json={"body": "   "})

    assert response.status_code == 422
    assert response.json()["detail"] == "Bloom note cannot be blank"
    assert client.get("/api/v1/notes").json() == {"items": []}


def test_overlong_note_returns_422(client: TestClient) -> None:
    response = client.put(
        f"/api/v1/notes/{TRACK_ID}",
        json={"body": "a" * 281},
    )

    assert response.status_code == 422


def test_delete_note_and_repeat_is_safe(client: TestClient) -> None:
    client.put(f"/api/v1/notes/{TRACK_ID}", json={"body": "Temporary"})

    first_delete = client.delete(f"/api/v1/notes/{TRACK_ID}")
    second_delete = client.delete(f"/api/v1/notes/{TRACK_ID}")

    assert first_delete.status_code == 204
    assert second_delete.status_code == 204
    assert client.get(f"/api/v1/notes/{TRACK_ID}").status_code == 404
    assert client.get("/api/v1/notes").json() == {"items": []}
