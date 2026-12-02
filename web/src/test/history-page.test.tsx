import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "../api/client";
import type { RecentBloomItem } from "../api/types";
import { HistoryPage } from "../pages/HistoryPage";
import { QueryProvider } from "../providers/QueryProvider";
import { createTestQueryClient } from "./test-utils";

function PlayerRouteProbe() {
  const location = useLocation();
  return (
    <div>
      <span>Player studio</span>
      <span>{`nav:${location.pathname}${location.search}`}</span>
    </div>
  );
}

const bloomItems: RecentBloomItem[] = [
  {
    id: 3,
    track_id: "demo-track-002",
    title: "Sunbeam Carousel",
    artist_name: "Greenhouse Quartet",
    artwork: { local_path: "/static/demo/artwork/sunbeam-carousel.png" },
    playable_in_demo_mode: true,
    listening_status: "skipped",
    occurred_at: "2026-08-01T18:30:00Z",
  },
  {
    id: 2,
    track_id: "demo-track-001",
    title: "Morning Dew Waltz",
    artist_name: "Petal & Pine",
    artwork: { local_path: "/static/demo/artwork/morning-dew-waltz.png" },
    playable_in_demo_mode: true,
    listening_status: "completed",
    occurred_at: "2026-08-01T16:05:00Z",
  },
  {
    id: 1,
    track_id: "demo-track-001",
    title: "Morning Dew Waltz",
    artist_name: "Petal & Pine",
    artwork: { local_path: "/static/demo/artwork/morning-dew-waltz.png" },
    playable_in_demo_mode: true,
    listening_status: "played",
    occurred_at: "2026-07-31T21:10:00Z",
  },
];

function renderHistory(initialEntry = "/history") {
  return render(
    <QueryProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/player" element={<PlayerRouteProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryProvider>,
  );
}

describe("HistoryPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(apiClient, "getNotes").mockResolvedValue({ items: [] });
  });

  it("shows an empty state when there is no listening history", async () => {
    vi.spyOn(apiClient, "getRecentBlooms").mockResolvedValue({ items: [] });

    renderHistory();

    expect(
      await screen.findByRole("heading", { name: "Listening history" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/No blooms yet/i),
    ).toBeInTheDocument();
  });

  it("groups blooms by date and distinguishes listening statuses", async () => {
    vi.spyOn(apiClient, "getRecentBlooms").mockResolvedValue({
      items: bloomItems,
    });

    renderHistory();

    expect(await screen.findByText("Sunbeam Carousel")).toBeInTheDocument();
    expect(screen.getAllByText("Morning Dew Waltz")).toHaveLength(2);
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("Played")).toBeInTheDocument();
    expect(screen.getByText("Skipped")).toBeInTheDocument();

    const daySections = screen.getAllByRole("heading", { level: 2 });
    expect(daySections.length).toBeGreaterThanOrEqual(2);
    expect(
      within(daySections[0]!.closest("section")!).getByText("Sunbeam Carousel"),
    ).toBeInTheDocument();
  });

  it("shows a loading state while history is fetching", async () => {
    vi.spyOn(apiClient, "getRecentBlooms").mockImplementation(
      () => new Promise(() => undefined),
    );

    renderHistory();

    expect(
      await screen.findByText("Gathering recent blooms"),
    ).toBeInTheDocument();
  });

  it("shows a saved bloom note beside the matching track", async () => {
    vi.spyOn(apiClient, "getRecentBlooms").mockResolvedValue({
      items: bloomItems,
    });
    vi.spyOn(apiClient, "getNotes").mockResolvedValue({
      items: [
        {
          id: 9,
          track_id: "demo-track-001",
          title: "Morning Dew Waltz",
          artist_name: "Petal & Pine",
          artwork: { local_path: "/static/demo/artwork/morning-dew-waltz.png" },
          body: "First light in the greenhouse.",
          updated_at: "2026-08-01T16:06:00Z",
        },
      ],
    });

    renderHistory();

    expect(
      await screen.findAllByText("First light in the greenhouse."),
    ).toHaveLength(2);
    const carousel = screen.getByText("Sunbeam Carousel").closest("li");
    expect(carousel).not.toHaveTextContent("First light in the greenhouse.");
  });

  it("keeps listening history when bloom notes fail to load", async () => {
    vi.spyOn(apiClient, "getRecentBlooms").mockResolvedValue({
      items: bloomItems,
    });
    vi.spyOn(apiClient, "getNotes").mockRejectedValue(new Error("notes down"));

    renderHistory();

    expect(await screen.findByText("Sunbeam Carousel")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /bloom notes could not be loaded/i,
    );
  });

  it("shows an error state when the history request fails", async () => {
    vi.spyOn(apiClient, "getRecentBlooms").mockRejectedValue(
      new Error("History unavailable"),
    );

    renderHistory();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Unable to load listening history/i,
    );
  });

  it("opens the player with a play handoff for a recent bloom", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getRecentBlooms").mockResolvedValue({
      items: bloomItems,
    });
    const playSpy = vi.spyOn(apiClient, "play");

    renderHistory();

    await user.click(
      await screen.findByRole("button", { name: "Play Sunbeam Carousel" }),
    );

    expect(playSpy).not.toHaveBeenCalled();
    expect(
      await screen.findByText("nav:/player?play=demo-track-002"),
    ).toBeInTheDocument();
  });

  it("queues a recent bloom and shows confirmation", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "getRecentBlooms").mockResolvedValue({
      items: bloomItems,
    });
    const queueSpy = vi.spyOn(apiClient, "queueTrack").mockResolvedValue({
      state: "stopped",
      active_track: null,
      queue: [],
      queue_index: null,
      volume: { level: 0.8 },
      shuffle: false,
      repeat_mode: "off",
    });

    renderHistory();

    await user.click(
      await screen.findByRole("button", { name: "Queue Sunbeam Carousel" }),
    );

    expect(queueSpy).toHaveBeenCalledWith("demo-track-002");
    expect(await screen.findByRole("status")).toHaveTextContent(
      /Queued Sunbeam Carousel/i,
    );
  });

  it("disables play and queue for tracks that are not demo-playable", async () => {
    vi.spyOn(apiClient, "getRecentBlooms").mockResolvedValue({
      items: [
        {
          ...bloomItems[0]!,
          playable_in_demo_mode: false,
        },
      ],
    });

    renderHistory();

    expect(
      await screen.findByRole("button", { name: "Play Sunbeam Carousel" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Queue Sunbeam Carousel" }),
    ).toBeDisabled();
  });
});
