import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "../api/client";
import type { PlaylistDetail, PlaylistSummary, Track } from "../api/types";
import { BloomListsSection } from "../components/player/BloomListsSection";
import { QueryProvider } from "../providers/QueryProvider";
import { createTestQueryClient } from "./test-utils";

const dew: Track = {
  id: "demo-track-001",
  title: "Morning Dew Waltz",
  artist_id: "artist-petal-pine",
  artist_name: "Petal & Pine",
  album_id: "album-greenhouse-echoes",
  album_title: "Greenhouse Echoes",
  duration_ms: 184_000,
  artwork: { local_path: "/static/demo/artwork/morning-dew-waltz.png" },
  audio: { local_path: "/static/demo/audio/morning-dew-waltz.wav" },
  mood: "calm",
  genre: "acoustic garden",
  accent_theme: {
    primary: "#7BC47F",
    secondary: "#F4E1A1",
    background: "#F7FBF4",
  },
  playable_in_demo_mode: true,
};

const quartz: Track = {
  ...dew,
  id: "track-quartz",
  title: "Quartz",
  artist_name: "Glass Garden",
  artwork: { url: "https://demo.musicbloom.local/artwork/quartz.png" },
  playable_in_demo_mode: false,
};

function detailFor(
  id: number,
  name: string,
  tracks: PlaylistDetail["tracks"] = [],
): PlaylistDetail {
  return {
    id,
    name,
    tracks,
    created_at: "2026-08-01T18:00:00Z",
    updated_at: "2026-08-01T18:00:00Z",
  };
}

function summaryFor(detail: PlaylistDetail): PlaylistSummary {
  return {
    id: detail.id,
    name: detail.name,
    track_count: detail.tracks.length,
    created_at: detail.created_at,
    updated_at: detail.updated_at,
  };
}

function trackItem(
  track: Track,
  position: number,
): PlaylistDetail["tracks"][number] {
  return {
    id: position + 1,
    track_id: track.id,
    title: track.title,
    artist_name: track.artist_name,
    artwork: track.artwork,
    duration_ms: track.duration_ms,
    playable_in_demo_mode: track.playable_in_demo_mode,
    position,
  };
}

function renderLists(tracks: Track[] = [dew, quartz]) {
  const onPlay = vi.fn();
  const onQueue = vi.fn();
  const view = render(
    <QueryProvider client={createTestQueryClient()}>
      <BloomListsSection tracks={tracks} onPlay={onPlay} onQueue={onQueue} />
    </QueryProvider>,
  );
  return { onPlay, onQueue, unmount: view.unmount };
}

function installStore(initial: PlaylistDetail[] = []) {
  const details = new Map<number, PlaylistDetail>(
    initial.map((playlist) => [playlist.id, playlist]),
  );
  let lists = initial.map(summaryFor);
  let nextId = initial.reduce((max, playlist) => Math.max(max, playlist.id), 0) + 1;

  vi.spyOn(apiClient, "getPlaylists").mockImplementation(async () => ({
    items: lists.map((item) => ({ ...item })),
  }));
  vi.spyOn(apiClient, "getPlaylist").mockImplementation(async (playlistId) => {
    const playlist = details.get(playlistId);
    if (!playlist) {
      throw new Error("missing bloom list");
    }
    return structuredClone(playlist);
  });
  vi.spyOn(apiClient, "createPlaylist").mockImplementation(async (name) => {
    const playlist = detailFor(nextId, name);
    nextId += 1;
    details.set(playlist.id, playlist);
    lists = [summaryFor(playlist), ...lists];
    return structuredClone(playlist);
  });
  vi.spyOn(apiClient, "renamePlaylist").mockImplementation(async (playlistId, name) => {
    const current = details.get(playlistId);
    if (!current) {
      throw new Error("missing bloom list");
    }
    const playlist = { ...current, name };
    details.set(playlistId, playlist);
    lists = lists.map((item) =>
      item.id === playlistId ? summaryFor(playlist) : item,
    );
    return structuredClone(playlist);
  });
  vi.spyOn(apiClient, "deletePlaylist").mockImplementation(async (playlistId) => {
    details.delete(playlistId);
    lists = lists.filter((item) => item.id !== playlistId);
  });
  vi.spyOn(apiClient, "addPlaylistTrack").mockImplementation(
    async (playlistId, trackId) => {
      const current = details.get(playlistId);
      const track = [dew, quartz].find((item) => item.id === trackId);
      if (!current || !track) {
        throw new Error("missing track");
      }
      const entry = trackItem(track, current.tracks.length);
      const playlist = { ...current, tracks: [...current.tracks, entry] };
      details.set(playlistId, playlist);
      lists = lists.map((item) =>
        item.id === playlistId ? summaryFor(playlist) : item,
      );
      return entry;
    },
  );
  vi.spyOn(apiClient, "removePlaylistTrack").mockImplementation(
    async (playlistId, trackId) => {
      const current = details.get(playlistId);
      if (!current) {
        throw new Error("missing bloom list");
      }
      const playlist = {
        ...current,
        tracks: current.tracks.filter((item) => item.track_id !== trackId),
      };
      details.set(playlistId, playlist);
      lists = lists.map((item) =>
        item.id === playlistId ? summaryFor(playlist) : item,
      );
    },
  );
}

describe("bloom lists", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows an empty list and creates one from a name", async () => {
    installStore();
    const user = userEvent.setup();
    renderLists();

    expect(await screen.findByText(/No bloom lists yet/i)).toBeInTheDocument();
    expect(screen.getByText("0 lists")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create list" })).toBeDisabled();

    await user.type(screen.getByLabelText("New list"), "   ");
    expect(screen.getByRole("button", { name: "Create list" })).toBeDisabled();

    await user.clear(screen.getByLabelText("New list"));
    await user.type(screen.getByLabelText("New list"), "Dawn Chorus");
    await user.click(screen.getByRole("button", { name: "Create list" }));

    expect(
      await screen.findByRole("button", { name: "Dawn Chorus" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Dawn Chorus" })).toBeInTheDocument();
    expect(screen.getByText("1 list")).toBeInTheDocument();
    expect(screen.getByText("0 tracks")).toBeInTheDocument();
    expect(
      screen.getByText(/This list is empty. Add a catalog track below./i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("New list")).toHaveValue("");
  });

  it("adds, plays, queues, and removes tracks", async () => {
    installStore([detailFor(3, "Dawn Chorus")]);
    const user = userEvent.setup();
    const { onPlay, onQueue } = renderLists();

    await user.click(await screen.findByRole("button", { name: "Dawn Chorus" }));
    expect(await screen.findByLabelText("Track to add")).toHaveValue("demo-track-001");

    await user.selectOptions(screen.getByLabelText("Track to add"), "track-quartz");
    await user.click(screen.getByRole("button", { name: "Add to list" }));

    const playQuartz = await screen.findByRole("button", { name: "Play Quartz" });
    expect(playQuartz).toBeDisabled();
    expect(screen.getByRole("button", { name: "Queue Quartz" })).toBeDisabled();
    expect(document.querySelector(".bloom-lists-panel__artwork span")).toHaveTextContent(
      "Q",
    );
    expect(screen.getByText("1 track")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Track to add"), "demo-track-001");
    await user.click(screen.getByRole("button", { name: "Add to list" }));

    expect(await screen.findByRole("button", { name: "Play Morning Dew Waltz" })).toBeEnabled();
    expect(document.querySelector(".bloom-lists-panel__artwork img")).toHaveAttribute(
      "src",
      "/static/demo/artwork/morning-dew-waltz.png",
    );
    expect(screen.getByText("2 tracks")).toBeInTheDocument();
    expect(
      screen.getByText(/Every catalog track is already in this list./i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Play Morning Dew Waltz" }));
    await user.click(screen.getByRole("button", { name: "Queue Morning Dew Waltz" }));
    expect(onPlay).toHaveBeenCalledWith("demo-track-001");
    expect(onQueue).toHaveBeenCalledWith("demo-track-001");

    await user.click(
      screen.getByRole("button", {
        name: "Remove Morning Dew Waltz from Dawn Chorus",
      }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Play Morning Dew Waltz" }),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Play Quartz" })).toBeInTheDocument();
  });

  it("renames a list and can collapse it", async () => {
    installStore([detailFor(3, "Dawn Chorus")]);
    const user = userEvent.setup();
    renderLists();

    await user.click(await screen.findByRole("button", { name: "Dawn Chorus" }));
    const renameInput = await screen.findByLabelText("Rename list");
    expect(renameInput).toHaveValue("Dawn Chorus");
    await user.clear(renameInput);
    expect(screen.getByRole("button", { name: "Rename" })).toBeDisabled();
    await user.type(renameInput, "Evening Moss");
    await user.click(screen.getByRole("button", { name: "Rename" }));

    expect(
      await screen.findByRole("button", { name: "Evening Moss" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Evening Moss" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Evening Moss" }));
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Evening Moss" }),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Evening Moss" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("keeps the open list when a different list is deleted", async () => {
    installStore([
      detailFor(1, "Dawn Chorus", [trackItem(dew, 0)]),
      detailFor(2, "Evening Moss"),
    ]);
    const user = userEvent.setup();
    renderLists([dew]);

    await user.click(await screen.findByRole("button", { name: "Dawn Chorus" }));
    expect(
      await screen.findByRole("button", { name: "Play Morning Dew Waltz" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete Evening Moss" }));

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Delete Evening Moss" }),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: "Dawn Chorus" })).toBeInTheDocument();
    expect(screen.getByText("1 list")).toBeInTheDocument();
  });

  it("closes the detail after deleting the open list", async () => {
    installStore([detailFor(3, "Dawn Chorus")]);
    const user = userEvent.setup();
    renderLists();

    await user.click(await screen.findByRole("button", { name: "Dawn Chorus" }));
    expect(await screen.findByRole("heading", { name: "Dawn Chorus" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete Dawn Chorus" }));

    expect(await screen.findByText(/No bloom lists yet/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Dawn Chorus" }),
    ).not.toBeInTheDocument();
  });

  it("shows an error when bloom lists fail to load", async () => {
    vi.spyOn(apiClient, "getPlaylists").mockRejectedValue(new Error("offline"));
    renderLists();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Unable to load bloom lists/i,
    );
  });

  it("reports a create failure", async () => {
    installStore();
    vi.mocked(apiClient.createPlaylist).mockRejectedValue(new Error("taken"));
    const user = userEvent.setup();
    renderLists();

    await screen.findByText(/No bloom lists yet/i);
    await user.type(screen.getByLabelText("New list"), "Dawn Chorus");
    await user.click(screen.getByRole("button", { name: "Create list" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Unable to create that bloom list/i,
    );
  });

  it("reports rename and open failures", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getPlaylists").mockResolvedValue({
      items: [
        {
          id: 3,
          name: "Dawn Chorus",
          track_count: 0,
          created_at: "2026-08-01T18:00:00Z",
          updated_at: "2026-08-01T18:00:00Z",
        },
      ],
    });
    vi.spyOn(apiClient, "getPlaylist").mockRejectedValue(new Error("missing"));
    renderLists();

    await user.click(await screen.findByRole("button", { name: "Dawn Chorus" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Unable to open this bloom list/i,
    );
  });

  it("shows a rename failure after the list opens", async () => {
    installStore([detailFor(3, "Dawn Chorus")]);
    vi.mocked(apiClient.renamePlaylist).mockRejectedValue(new Error("taken"));
    const user = userEvent.setup();
    renderLists();

    await user.click(await screen.findByRole("button", { name: "Dawn Chorus" }));
    const renameInput = await screen.findByLabelText("Rename list");
    await user.clear(renameInput);
    await user.type(renameInput, "Evening Moss");
    await user.click(screen.getByRole("button", { name: "Rename" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Unable to rename that bloom list/i,
    );
  });

  it("shows loading states for the list and the open detail", async () => {
    const user = userEvent.setup();
    const playlists = vi
      .spyOn(apiClient, "getPlaylists")
      .mockImplementation(() => new Promise(() => undefined));
    const { unmount } = renderLists();

    expect(await screen.findByText("Gathering bloom lists")).toBeInTheDocument();
    unmount();

    playlists.mockResolvedValue({
      items: [
        {
          id: 3,
          name: "Dawn Chorus",
          track_count: 0,
          created_at: "2026-08-01T18:00:00Z",
          updated_at: "2026-08-01T18:00:00Z",
        },
      ],
    });
    vi.spyOn(apiClient, "getPlaylist").mockImplementation(
      () => new Promise(() => undefined),
    );
    renderLists();

    await user.click(await screen.findByRole("button", { name: "Dawn Chorus" }));
    expect(await screen.findByText("Opening bloom list")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dawn Chorus" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("disables delete while the request is in flight", async () => {
    const playlist = detailFor(3, "Dawn Chorus");
    let lists = [summaryFor(playlist)];
    vi.spyOn(apiClient, "getPlaylists").mockImplementation(async () => ({
      items: lists.map((item) => ({ ...item })),
    }));
    vi.spyOn(apiClient, "getPlaylist").mockResolvedValue(playlist);
    let resolveDelete: () => void = () => undefined;
    vi.spyOn(apiClient, "deletePlaylist").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = () => {
            lists = [];
            resolve();
          };
        }),
    );
    const user = userEvent.setup();
    renderLists();

    await user.click(await screen.findByRole("button", { name: "Delete Dawn Chorus" }));
    expect(screen.getByRole("button", { name: "Delete Dawn Chorus" })).toBeDisabled();
    resolveDelete();
    expect(await screen.findByText(/No bloom lists yet/i)).toBeInTheDocument();
  });
});
