import { useState, type FormEvent } from "react";

import { resolveMediaPath } from "../../api/client";
import type { PlaylistDetail, PlaylistSummary, Track } from "../../api/types";
import { formatTime } from "../../player/format";
import { EmptyState } from "../EmptyState";
import { InlineAlert } from "../InlineAlert";
import { LoadingState } from "../LoadingState";

interface BloomListsPanelProps {
  playlists: PlaylistSummary[];
  selectedId: number | null;
  selectedPlaylist: PlaylistDetail | null;
  tracks: Track[];
  isLoading: boolean;
  isDetailLoading: boolean;
  isError: boolean;
  isDetailError: boolean;
  actionError: string | null;
  isCreating: boolean;
  isRenaming: boolean;
  isAdding: boolean;
  isDeleting: (playlistId: number) => boolean;
  isRemoving: (trackId: string) => boolean;
  onSelect: (playlistId: number) => void;
  onCreate: (name: string) => void;
  onRename: (playlistId: number, name: string) => void;
  onDelete: (playlistId: number) => void;
  onAddTrack: (playlistId: number, trackId: string) => void;
  onRemoveTrack: (playlistId: number, trackId: string) => void;
  onPlay: (trackId: string) => void;
  onQueue: (trackId: string) => void;
}

function trackCountLabel(count: number): string {
  return `${count} track${count === 1 ? "" : "s"}`;
}

export function BloomListsPanel({
  playlists,
  selectedId,
  selectedPlaylist,
  tracks,
  isLoading,
  isDetailLoading,
  isError,
  isDetailError,
  actionError,
  isCreating,
  isRenaming,
  isAdding,
  isDeleting,
  isRemoving,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  onAddTrack,
  onRemoveTrack,
  onPlay,
  onQueue,
}: BloomListsPanelProps) {
  const [name, setName] = useState("");
  const trimmedName = name.trim();

  const submitCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmedName || isCreating) {
      return;
    }
    onCreate(trimmedName);
    setName("");
  };

  return (
    <section className="bloom-lists-panel" aria-label="Bloom lists">
      <div className="panel-heading">
        <h3>Bloom lists</h3>
        <span className="muted">
          {playlists.length} list{playlists.length === 1 ? "" : "s"}
        </span>
      </div>

      <form className="bloom-lists-panel__form" onSubmit={submitCreate}>
        <label htmlFor="bloom-list-name">New list</label>
        <input
          id="bloom-list-name"
          value={name}
          maxLength={80}
          placeholder="Dawn Chorus"
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <button type="submit" disabled={isCreating || trimmedName.length === 0}>
          Create list
        </button>
      </form>

      {actionError ? <InlineAlert>{actionError}</InlineAlert> : null}

      {isLoading ? <LoadingState label="Gathering bloom lists" /> : null}

      {isError ? (
        <InlineAlert>
          Unable to load bloom lists. Please try again in a moment.
        </InlineAlert>
      ) : null}

      {!isLoading && !isError && playlists.length === 0 ? (
        <EmptyState>
          No bloom lists yet. Name a list, then add tracks from the catalog.
        </EmptyState>
      ) : null}

      {!isLoading && !isError && playlists.length > 0 ? (
        <ul className="bloom-lists-panel__lists">
          {playlists.map((playlist) => {
            const selected = selectedId === playlist.id;

            return (
              <li key={playlist.id} className="bloom-lists-panel__row">
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    onSelect(playlist.id);
                  }}
                >
                  {playlist.name}
                </button>
                <span className="muted">{trackCountLabel(playlist.track_count)}</span>
                <button
                  type="button"
                  aria-label={`Delete ${playlist.name}`}
                  disabled={isDeleting(playlist.id)}
                  onClick={() => {
                    onDelete(playlist.id);
                  }}
                >
                  Delete
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {selectedId !== null && isDetailLoading ? (
        <LoadingState label="Opening bloom list" />
      ) : null}

      {selectedId !== null && isDetailError ? (
        <InlineAlert>
          Unable to open this bloom list. Please try again in a moment.
        </InlineAlert>
      ) : null}

      {selectedPlaylist && !isDetailError ? (
        <PlaylistDetailView
          key={`${selectedPlaylist.id}:${selectedPlaylist.name}`}
          playlist={selectedPlaylist}
          tracks={tracks}
          isRenaming={isRenaming}
          isAdding={isAdding}
          isRemoving={isRemoving}
          onRename={onRename}
          onAddTrack={onAddTrack}
          onRemoveTrack={onRemoveTrack}
          onPlay={onPlay}
          onQueue={onQueue}
        />
      ) : null}
    </section>
  );
}

interface PlaylistDetailViewProps {
  playlist: PlaylistDetail;
  tracks: Track[];
  isRenaming: boolean;
  isAdding: boolean;
  isRemoving: (trackId: string) => boolean;
  onRename: (playlistId: number, name: string) => void;
  onAddTrack: (playlistId: number, trackId: string) => void;
  onRemoveTrack: (playlistId: number, trackId: string) => void;
  onPlay: (trackId: string) => void;
  onQueue: (trackId: string) => void;
}

function PlaylistDetailView({
  playlist,
  tracks,
  isRenaming,
  isAdding,
  isRemoving,
  onRename,
  onAddTrack,
  onRemoveTrack,
  onPlay,
  onQueue,
}: PlaylistDetailViewProps) {
  const [renameName, setRenameName] = useState(playlist.name);
  const trimmedRename = renameName.trim();
  const savedTrackIds = new Set(playlist.tracks.map((item) => item.track_id));
  const availableTracks = tracks.filter((track) => !savedTrackIds.has(track.id));
  const [trackId, setTrackId] = useState(availableTracks[0]?.id ?? "");
  const selectedTrackId = availableTracks.some((track) => track.id === trackId)
    ? trackId
    : (availableTracks[0]?.id ?? "");

  const submitRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmedRename || isRenaming) {
      return;
    }
    onRename(playlist.id, trimmedRename);
  };

  const submitAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTrackId || isAdding) {
      return;
    }
    onAddTrack(playlist.id, selectedTrackId);
  };

  return (
    <div className="bloom-lists-panel__detail">
      <h4>{playlist.name}</h4>

      <form className="bloom-lists-panel__form" onSubmit={submitRename}>
        <label htmlFor="bloom-list-rename">Rename list</label>
        <input
          id="bloom-list-rename"
          value={renameName}
          maxLength={80}
          onChange={(event) => {
            setRenameName(event.target.value);
          }}
        />
        <button type="submit" disabled={isRenaming || trimmedRename.length === 0}>
          Rename
        </button>
      </form>

      {playlist.tracks.length === 0 ? (
        <EmptyState>This list is empty. Add a catalog track below.</EmptyState>
      ) : (
        <ul className="bloom-lists-panel__tracks">
          {playlist.tracks.map((item) => {
            const artworkSrc = resolveMediaPath(item.artwork);

            return (
              <li key={item.id} className="bloom-lists-panel__track">
                <div className="bloom-lists-panel__artwork" aria-hidden="true">
                  {artworkSrc ? (
                    <img src={artworkSrc} alt="" />
                  ) : (
                    <span>{item.title.slice(0, 1)}</span>
                  )}
                </div>
                <div className="bloom-lists-panel__meta">
                  <strong>{item.title}</strong>
                  <span className="muted">
                    {item.artist_name} · {formatTime(item.duration_ms)}
                  </span>
                </div>
                <div className="bloom-lists-panel__actions">
                  <button
                    type="button"
                    aria-label={`Play ${item.title}`}
                    disabled={!item.playable_in_demo_mode}
                    onClick={() => {
                      onPlay(item.track_id);
                    }}
                  >
                    Play
                  </button>
                  <button
                    type="button"
                    aria-label={`Queue ${item.title}`}
                    disabled={!item.playable_in_demo_mode}
                    onClick={() => {
                      onQueue(item.track_id);
                    }}
                  >
                    Queue
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.title} from ${playlist.name}`}
                    disabled={isRemoving(item.track_id)}
                    onClick={() => {
                      onRemoveTrack(playlist.id, item.track_id);
                    }}
                  >
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {availableTracks.length === 0 ? (
        <EmptyState>Every catalog track is already in this list.</EmptyState>
      ) : (
        <form className="bloom-lists-panel__form" onSubmit={submitAdd}>
          <label htmlFor="bloom-list-track">Track to add</label>
          <select
            id="bloom-list-track"
            value={selectedTrackId}
            onChange={(event) => {
              setTrackId(event.target.value);
            }}
          >
            {availableTracks.map((track) => (
              <option key={track.id} value={track.id}>
                {track.title}
              </option>
            ))}
          </select>
          <button type="submit" disabled={isAdding || selectedTrackId.length === 0}>
            Add to list
          </button>
        </form>
      )}
    </div>
  );
}
