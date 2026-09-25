"""Tests for bloom list API."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from musicbloom.db.init import get_demo_user
from musicbloom.repositories.playlist import PlaylistRepository

TRACK_ID = "demo-track-001"
OTHER_TRACK_ID = "demo-track-002"


def _create(client: TestClient, name: str) -> dict[str, object]:
    response = client.post("/api/v1/playlists", json={"name": name})
    assert response.status_code == 201
    payload: dict[str, object] = response.json()
    return payload


def test_list_playlists_empty(client: TestClient) -> None:
    response = client.get("/api/v1/playlists")

    assert response.status_code == 200
    assert response.json() == {"items": []}


def test_create_playlist_trims_name_and_starts_empty(client: TestClient) -> None:
    payload = _create(client, "  Dawn Chorus  ")

    assert payload["name"] == "Dawn Chorus"
    assert payload["tracks"] == []
    assert isinstance(payload["created_at"], str)
    assert isinstance(payload["updated_at"], str)

    listed = client.get("/api/v1/playlists")
    assert listed.status_code == 200
    items = listed.json()["items"]
    assert len(items) == 1
    assert items[0]["name"] == "Dawn Chorus"
    assert items[0]["track_count"] == 0


def test_playlists_are_listed_newest_first(client: TestClient) -> None:
    _create(client, "First Light")
    _create(client, "Second Light")

    names = [item["name"] for item in client.get("/api/v1/playlists").json()["items"]]
    assert names == ["Second Light", "First Light"]


def test_blank_playlist_name_returns_422(client: TestClient) -> None:
    response = client.post("/api/v1/playlists", json={"name": "   "})

    assert response.status_code == 422
    assert "blank" in response.json()["detail"].lower()


def test_playlist_name_over_limit_returns_422(client: TestClient) -> None:
    response = client.post("/api/v1/playlists", json={"name": "a" * 81})

    assert response.status_code == 422


def test_duplicate_playlist_name_returns_409(client: TestClient) -> None:
    _create(client, "Dawn Chorus")

    response = client.post("/api/v1/playlists", json={"name": " Dawn Chorus "})

    assert response.status_code == 409
    assert "already exists" in response.json()["detail"].lower()
    assert len(client.get("/api/v1/playlists").json()["items"]) == 1


def test_get_missing_playlist_returns_404(client: TestClient) -> None:
    response = client.get("/api/v1/playlists/999")

    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_rename_playlist_trims_name(client: TestClient) -> None:
    created = _create(client, "Dawn Chorus")

    response = client.put(
        f"/api/v1/playlists/{created['id']}",
        json={"name": "  Evening Moss  "},
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Evening Moss"
    listed = client.get("/api/v1/playlists").json()["items"]
    assert listed[0]["name"] == "Evening Moss"


def test_rename_to_the_same_name_is_safe(client: TestClient) -> None:
    created = _create(client, "Dawn Chorus")

    response = client.put(
        f"/api/v1/playlists/{created['id']}",
        json={"name": "Dawn Chorus"},
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Dawn Chorus"


def test_rename_conflict_returns_409(client: TestClient) -> None:
    first = _create(client, "Dawn Chorus")
    second = _create(client, "Evening Moss")

    response = client.put(
        f"/api/v1/playlists/{second['id']}",
        json={"name": first["name"]},
    )

    assert response.status_code == 409
    assert "already exists" in response.json()["detail"].lower()


def test_rename_blank_name_returns_422(client: TestClient) -> None:
    created = _create(client, "Dawn Chorus")

    response = client.put(
        f"/api/v1/playlists/{created['id']}",
        json={"name": "   "},
    )

    assert response.status_code == 422
    assert "blank" in response.json()["detail"].lower()


def test_rename_missing_playlist_returns_404(client: TestClient) -> None:
    response = client.put("/api/v1/playlists/999", json={"name": "Missing"})

    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_delete_empty_playlist_and_repeat_is_not_found(client: TestClient) -> None:
    created = _create(client, "Dawn Chorus")

    first_delete = client.delete(f"/api/v1/playlists/{created['id']}")
    second_delete = client.delete(f"/api/v1/playlists/{created['id']}")

    assert first_delete.status_code == 204
    assert second_delete.status_code == 404
    assert client.get("/api/v1/playlists").json() == {"items": []}


def test_delete_playlist_removes_saved_tracks(
    client: TestClient,
    db_session: Session,
) -> None:
    created = _create(client, "Dawn Chorus")
    playlist_id = int(created["id"])
    added = client.post(
        f"/api/v1/playlists/{playlist_id}/tracks",
        json={"track_id": TRACK_ID},
    )
    assert added.status_code == 200

    response = client.delete(f"/api/v1/playlists/{playlist_id}")

    assert response.status_code == 204
    assert PlaylistRepository(db_session).list_tracks(playlist_id) == []
    assert client.get(f"/api/v1/playlists/{playlist_id}").status_code == 404


def test_add_track_returns_enriched_item_and_updates_count(client: TestClient) -> None:
    created = _create(client, "Dawn Chorus")
    playlist_id = created["id"]

    response = client.post(
        f"/api/v1/playlists/{playlist_id}/tracks",
        json={"track_id": TRACK_ID},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["track_id"] == TRACK_ID
    assert payload["title"] == "Morning Dew Waltz"
    assert payload["artist_name"] == "Petal & Pine"
    assert payload["artwork"]["local_path"]
    assert payload["playable_in_demo_mode"] is True
    assert payload["position"] == 0

    detail = client.get(f"/api/v1/playlists/{playlist_id}")
    assert detail.status_code == 200
    assert [item["track_id"] for item in detail.json()["tracks"]] == [TRACK_ID]
    listed = client.get("/api/v1/playlists").json()["items"]
    assert listed[0]["track_count"] == 1


def test_add_track_is_idempotent_and_preserves_order(client: TestClient) -> None:
    created = _create(client, "Dawn Chorus")
    playlist_id = created["id"]
    first = client.post(
        f"/api/v1/playlists/{playlist_id}/tracks",
        json={"track_id": TRACK_ID},
    )
    second_track = client.post(
        f"/api/v1/playlists/{playlist_id}/tracks",
        json={"track_id": OTHER_TRACK_ID},
    )
    repeated = client.post(
        f"/api/v1/playlists/{playlist_id}/tracks",
        json={"track_id": TRACK_ID},
    )

    assert first.status_code == 200
    assert second_track.status_code == 200
    assert repeated.status_code == 200
    assert first.json()["id"] == repeated.json()["id"]
    assert second_track.json()["position"] == 1

    detail = client.get(f"/api/v1/playlists/{playlist_id}").json()
    assert [item["track_id"] for item in detail["tracks"]] == [
        TRACK_ID,
        OTHER_TRACK_ID,
    ]
    assert client.get("/api/v1/playlists").json()["items"][0]["track_count"] == 2


def test_add_unknown_track_returns_404(client: TestClient) -> None:
    created = _create(client, "Dawn Chorus")

    response = client.post(
        f"/api/v1/playlists/{created['id']}/tracks",
        json={"track_id": "missing-track"},
    )

    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_add_track_to_missing_playlist_returns_404(client: TestClient) -> None:
    response = client.post(
        "/api/v1/playlists/999/tracks",
        json={"track_id": TRACK_ID},
    )

    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_playlist_detail_skips_unknown_catalog_tracks(
    client: TestClient,
    db_session: Session,
) -> None:
    created = _create(client, "Dawn Chorus")
    playlist_id = int(created["id"])
    user = get_demo_user(db_session)
    PlaylistRepository(db_session).add_track(
        playlist_id=playlist_id,
        user_id=user.id,
        track_id="missing-track",
    )
    db_session.commit()
    client.post(
        f"/api/v1/playlists/{playlist_id}/tracks",
        json={"track_id": TRACK_ID},
    )

    detail = client.get(f"/api/v1/playlists/{playlist_id}")

    assert detail.status_code == 200
    track_ids = [item["track_id"] for item in detail.json()["tracks"]]
    assert track_ids == [TRACK_ID]


def test_remove_track_and_repeat_is_safe(client: TestClient) -> None:
    created = _create(client, "Dawn Chorus")
    playlist_id = created["id"]
    client.post(
        f"/api/v1/playlists/{playlist_id}/tracks",
        json={"track_id": TRACK_ID},
    )
    client.post(
        f"/api/v1/playlists/{playlist_id}/tracks",
        json={"track_id": OTHER_TRACK_ID},
    )

    first_delete = client.delete(
        f"/api/v1/playlists/{playlist_id}/tracks/{TRACK_ID}",
    )
    second_delete = client.delete(
        f"/api/v1/playlists/{playlist_id}/tracks/{TRACK_ID}",
    )

    assert first_delete.status_code == 204
    assert second_delete.status_code == 204
    detail = client.get(f"/api/v1/playlists/{playlist_id}").json()
    assert [item["track_id"] for item in detail["tracks"]] == [OTHER_TRACK_ID]


def test_remove_track_from_missing_playlist_returns_404(client: TestClient) -> None:
    response = client.delete(f"/api/v1/playlists/999/tracks/{TRACK_ID}")

    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()
