import { buildApiUrl } from "../config/env";
import type {
  ActiveTrack,
  AudioSource,
  ListeningEventRecord,
  ListeningEventType,
  PaginatedTrackResponse,
  PlayerSession,
  RepeatMode,
  Track,
  TrackArtwork,
} from "./types";
import { ApiError, NetworkError } from "./types";

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const bodyText = await response.text();

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const parsed = JSON.parse(bodyText) as { detail?: string };
      if (typeof parsed.detail === "string" && parsed.detail.trim()) {
        message = parsed.detail;
      }
    } catch {
      // Keep the generic status message when the body is not JSON.
    }
    throw new ApiError(message, response.status, bodyText);
  }

  if (!bodyText) {
    if (response.status === 204) {
      return undefined as T;
    }
    throw new ApiError("Empty response body", response.status, bodyText);
  }

  return JSON.parse(bodyText) as T;
}

async function apiRequest<T>(
  path: string,
  init: RequestInit,
): Promise<T> {
  const url = buildApiUrl(path);

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...init.headers,
      },
    });

    return parseJsonResponse<T>(response);
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new NetworkError();
  }
}

export async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  return apiRequest<T>(path, { ...init, method: "GET" });
}

export async function apiPut<T>(
  path: string,
  body?: unknown,
  init?: RequestInit,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  const requestInit: RequestInit = {
    ...init,
    method: "PUT",
    headers,
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    requestInit.body = JSON.stringify(body);
  }

  return apiRequest<T>(path, requestInit);
}

export async function apiPost<T>(
  path: string,
  body?: unknown,
  init?: RequestInit,
): Promise<T> {
  return apiRequest<T>(path, {
    ...init,
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function apiDelete<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  return apiRequest<T>(path, { ...init, method: "DELETE" });
}

export function resolveMediaPath(source: TrackArtwork | AudioSource): string | null {
  if (source.local_path) {
    return source.local_path;
  }

  if (source.url && !source.url.includes("demo.musicbloom.local")) {
    return source.url;
  }

  return null;
}

export function getAudioAvailability(
  track: Pick<ActiveTrack | Track, "playable_in_demo_mode" | "audio">,
): import("./types").AudioAvailability {
  if (!track.playable_in_demo_mode) {
    return "preview-only";
  }

  if (resolveMediaPath(track.audio)) {
    return "available";
  }

  return "unavailable";
}

export const apiClient = {
  getHealth: () => apiGet<import("./types").HealthResponse>("/api/health"),
  getRoot: () => apiGet<import("./types").RootResponse>("/"),
  getTracks: (params?: Record<string, string | number | undefined>) => {
    const search = new URLSearchParams();
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== "") {
          search.set(key, String(value));
        }
      }
    }
    const query = search.toString();
    return apiGet<PaginatedTrackResponse>(
      `/api/v1/tracks${query ? `?${query}` : ""}`,
    );
  },
  getTrack: (trackId: string) => apiGet<Track>(`/api/v1/tracks/${trackId}`),
  getPlayerSession: () => apiGet<PlayerSession>("/api/v1/player"),
  play: (trackId?: string) =>
    apiPut<PlayerSession>(
      "/api/v1/player/play",
      trackId ? { track_id: trackId } : undefined,
    ),
  pause: () => apiPut<PlayerSession>("/api/v1/player/pause"),
  seek: (positionMs: number) =>
    apiPut<PlayerSession>("/api/v1/player/seek", { position_ms: positionMs }),
  setVolume: (level: number) =>
    apiPut<PlayerSession>("/api/v1/player/volume", { level }),
  setShuffle: (enabled: boolean) =>
    apiPut<PlayerSession>("/api/v1/player/shuffle", { enabled }),
  setRepeat: (mode: RepeatMode) =>
    apiPut<PlayerSession>("/api/v1/player/repeat", { mode }),
  next: () => apiPost<PlayerSession>("/api/v1/player/next"),
  previous: () => apiPost<PlayerSession>("/api/v1/player/previous"),
  queueTrack: (trackId: string, allowDuplicate = false) =>
    apiPost<PlayerSession>("/api/v1/player/queue", {
      track_id: trackId,
      allow_duplicate: allowDuplicate,
    }),
  removeFromQueue: (trackId: string) =>
    apiDelete<PlayerSession>(`/api/v1/player/queue/${trackId}`),
  submitListeningEvent: (payload: {
    track_id: string;
    event_type: ListeningEventType;
    position_ms: number;
    idempotency_key: string;
  }) => apiPost<ListeningEventRecord>("/api/v1/listening/events", payload),
  getRecentBlooms: (limit = 50) =>
    apiGet<import("./types").RecentBloomsResponse>(
      `/api/v1/history/recent?limit=${limit}`,
    ),
  getFavorites: () =>
    apiGet<import("./types").FavoritesResponse>("/api/v1/favorites"),
  addFavorite: (trackId: string) =>
    apiPut<import("./types").FavoriteTrackItem>(
      `/api/v1/favorites/${trackId}`,
    ),
  removeFavorite: (trackId: string) =>
    apiDelete<void>(`/api/v1/favorites/${trackId}`),
  getNotes: () => apiGet<import("./types").TrackNotesResponse>("/api/v1/notes"),
  getNote: (trackId: string) =>
    apiGet<import("./types").TrackNoteItem>(`/api/v1/notes/${trackId}`),
  saveNote: (trackId: string, body: string) =>
    apiPut<import("./types").TrackNoteItem>(`/api/v1/notes/${trackId}`, {
      body,
    }),
  deleteNote: (trackId: string) =>
    apiDelete<void>(`/api/v1/notes/${trackId}`),
  getPlaylists: () =>
    apiGet<import("./types").PlaylistsResponse>("/api/v1/playlists"),
  createPlaylist: (name: string) =>
    apiPost<import("./types").PlaylistDetail>("/api/v1/playlists", { name }),
  getPlaylist: (playlistId: number) =>
    apiGet<import("./types").PlaylistDetail>(`/api/v1/playlists/${playlistId}`),
  renamePlaylist: (playlistId: number, name: string) =>
    apiPut<import("./types").PlaylistDetail>(`/api/v1/playlists/${playlistId}`, {
      name,
    }),
  deletePlaylist: (playlistId: number) =>
    apiDelete<void>(`/api/v1/playlists/${playlistId}`),
  addPlaylistTrack: (playlistId: number, trackId: string) =>
    apiPost<import("./types").PlaylistTrackItem>(
      `/api/v1/playlists/${playlistId}/tracks`,
      { track_id: trackId },
    ),
  removePlaylistTrack: (playlistId: number, trackId: string) =>
    apiDelete<void>(`/api/v1/playlists/${playlistId}/tracks/${trackId}`),
  getGarden: () => apiGet<import("./gardenTypes").GardenState>("/api/v1/garden"),
  getDecorations: () =>
    apiGet<import("./gardenTypes").DecorationCatalogEntry[]>(
      "/api/v1/decorations",
    ),
  equipDecoration: (decorationId: string) =>
    apiPut<import("./gardenTypes").EquipDecorationResult>(
      `/api/v1/garden/decorations/${decorationId}/equip`,
    ),
  unequipDecoration: (decorationId: string) =>
    apiDelete<void>(`/api/v1/garden/decorations/${decorationId}/equip`),
  getSpotifyStatus: () =>
    apiGet<import("./spotifyTypes").SpotifyConnectionStatus>(
      "/api/v1/auth/spotify/status",
    ),
  disconnectSpotify: () =>
    apiDelete<import("./spotifyTypes").SpotifyDisconnectResult>(
      "/api/v1/auth/spotify",
    ),
  getSpotifyPlayer: () =>
    apiGet<import("./spotifyPlayerTypes").SpotifyPlayerSnapshot>(
      "/api/v1/spotify/player",
    ),
  spotifyPlay: () =>
    apiPut<import("./spotifyPlayerTypes").SpotifyPlayerSnapshot>(
      "/api/v1/spotify/player/play",
    ),
  spotifyPause: () =>
    apiPut<import("./spotifyPlayerTypes").SpotifyPlayerSnapshot>(
      "/api/v1/spotify/player/pause",
    ),
  spotifyNext: () =>
    apiPost<import("./spotifyPlayerTypes").SpotifyPlayerSnapshot>(
      "/api/v1/spotify/player/next",
    ),
  spotifyPrevious: () =>
    apiPost<import("./spotifyPlayerTypes").SpotifyPlayerSnapshot>(
      "/api/v1/spotify/player/previous",
    ),
  spotifySeek: (positionMs: number) =>
    apiPut<import("./spotifyPlayerTypes").SpotifyPlayerSnapshot>(
      "/api/v1/spotify/player/seek",
      { position_ms: positionMs },
    ),
  spotifySetVolume: (level: number) =>
    apiPut<import("./spotifyPlayerTypes").SpotifyPlayerSnapshot>(
      "/api/v1/spotify/player/volume",
      { level },
    ),
  getDevOpsStatus: () =>
    apiGet<import("./devopsTypes").DevOpsStatusSnapshot>(
      "/api/v1/devops/status",
    ),
  getDevOpsRuns: () =>
    apiGet<import("./devopsTypes").DevOpsRunsSnapshot>("/api/v1/devops/runs"),
};
