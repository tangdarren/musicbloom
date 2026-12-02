import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "../api/client";
import { PlayTrackFromQuery } from "../components/player/PlayTrackFromQuery";
import { PlaybackModeProvider } from "../player/PlaybackModeContext";
import { PlayerProvider } from "../player/PlayerContext";
import { QueryProvider } from "../providers/QueryProvider";
import { createTestQueryClient } from "./test-utils";

function renderWithPlayQuery(initialEntry: string) {
  return render(
    <QueryProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <PlaybackModeProvider>
          <PlayerProvider>
            <Routes>
              <Route
                path="/player"
                element={
                  <>
                    <PlayTrackFromQuery />
                    <div>Player ready</div>
                  </>
                }
              />
            </Routes>
          </PlayerProvider>
        </PlaybackModeProvider>
      </MemoryRouter>
    </QueryProvider>,
  );
}

describe("PlayTrackFromQuery", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.setItem("musicbloom-playback-mode", "spotify");
    vi.spyOn(apiClient, "getPlayerSession").mockResolvedValue({
      state: "stopped",
      active_track: null,
      queue: [],
      queue_index: null,
      volume: { level: 0.8 },
      shuffle: false,
      repeat_mode: "off",
    });
    vi.spyOn(apiClient, "getTracks").mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 20,
      total_pages: 0,
    });
  });

  it("forces demo mode and plays the requested track from the query string", async () => {
    const playSpy = vi.spyOn(apiClient, "play").mockResolvedValue({
      state: "playing",
      active_track: null,
      queue: [],
      queue_index: null,
      volume: { level: 0.8 },
      shuffle: false,
      repeat_mode: "off",
    });

    renderWithPlayQuery("/player?play=demo-track-002");

    expect(await screen.findByText("Player ready")).toBeInTheDocument();
    await waitFor(() => {
      expect(playSpy).toHaveBeenCalledWith("demo-track-002");
    });
    expect(window.localStorage.getItem("musicbloom-playback-mode")).toBe(
      "demo",
    );
  });
});
