"""Version 1 API router."""

from fastapi import APIRouter

from musicbloom.api.schemas import HealthResponse, build_health_response
from musicbloom.api.v1.routes.albums import router as albums_router
from musicbloom.api.v1.routes.artists import router as artists_router
from musicbloom.api.v1.routes.devops import router as devops_router
from musicbloom.api.v1.routes.favorites import router as favorites_router
from musicbloom.api.v1.routes.garden import router as garden_router
from musicbloom.api.v1.routes.history import router as history_router
from musicbloom.api.v1.routes.listening import router as listening_router
from musicbloom.api.v1.routes.notes import router as notes_router
from musicbloom.api.v1.routes.player import router as player_router
from musicbloom.api.v1.routes.playlists import router as playlists_router
from musicbloom.api.v1.routes.progress import router as progress_router
from musicbloom.api.v1.routes.quests import router as quests_router
from musicbloom.api.v1.routes.spotify_auth import router as spotify_auth_router
from musicbloom.api.v1.routes.spotify_player import router as spotify_player_router
from musicbloom.api.v1.routes.tracks import router as tracks_router

router = APIRouter(tags=["v1"])

router.include_router(tracks_router)
router.include_router(artists_router)
router.include_router(albums_router)
router.include_router(player_router)
router.include_router(listening_router)
router.include_router(history_router)
router.include_router(favorites_router)
router.include_router(playlists_router)
router.include_router(notes_router)
router.include_router(progress_router)
router.include_router(quests_router)
router.include_router(garden_router)
router.include_router(spotify_auth_router)
router.include_router(spotify_player_router)
router.include_router(devops_router)


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Health check",
    description="Return versioned service health status.",
)
def health_check_v1() -> HealthResponse:
    """Return versioned service health status."""
    return build_health_response()
