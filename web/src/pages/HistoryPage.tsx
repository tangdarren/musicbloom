import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { apiClient, resolveMediaPath } from "../api/client";
import type { ListeningStatus, RecentBloomItem } from "../api/types";
import { EmptyState } from "../components/EmptyState";
import { InlineAlert } from "../components/InlineAlert";
import { LoadingState } from "../components/LoadingState";
import { PageCard } from "../components/PageCard";
import { BLOOM_NOTES_QUERY_KEY } from "../player/useBloomNotes";

const RECENT_BLOOMS_KEY = ["history", "recent"] as const;

function statusLabel(status: ListeningStatus): string {
  switch (status) {
    case "completed":
      return "Completed";
    case "skipped":
      return "Skipped";
    default:
      return "Played";
  }
}

function formatDayHeading(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (left: Date, right: Date) =>
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate();

  if (sameDay(date, today)) {
    return "Today";
  }
  if (sameDay(date, yesterday)) {
    return "Yesterday";
  }
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(isoTimestamp: string): string {
  return new Date(isoTimestamp).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function dayKey(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function groupByDate(items: RecentBloomItem[]): Array<{
  key: string;
  heading: string;
  items: RecentBloomItem[];
}> {
  const groups = new Map<string, { heading: string; items: RecentBloomItem[] }>();

  for (const item of items) {
    const key = dayKey(item.occurred_at);
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(item);
      continue;
    }
    groups.set(key, {
      heading: formatDayHeading(item.occurred_at),
      items: [item],
    });
  }

  return [...groups.entries()].map(([key, group]) => ({
    key,
    heading: group.heading,
    items: group.items,
  }));
}

function actionErrorMessage(error: unknown, action: "play" | "queue"): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return action === "play"
    ? "Unable to play this track. Please try again."
    : "Unable to queue this track. Please try again.";
}

function BloomHistoryItem({
  item,
  note,
  isBusy,
  onPlay,
  onQueue,
}: {
  item: RecentBloomItem;
  note: string | null;
  isBusy: boolean;
  onPlay: (trackId: string) => void;
  onQueue: (trackId: string) => void;
}) {
  const artworkSrc = resolveMediaPath(item.artwork);
  const actionsDisabled = isBusy || !item.playable_in_demo_mode;

  return (
    <li className="recent-blooms__item">
      <div className="recent-blooms__artwork" aria-hidden="true">
        {artworkSrc ? (
          <img src={artworkSrc} alt="" />
        ) : (
          <span>{item.title.slice(0, 1)}</span>
        )}
      </div>
      <div className="recent-blooms__meta">
        <strong className="recent-blooms__title">{item.title}</strong>
        <span className="muted">{item.artist_name}</span>
        {note ? <span className="recent-blooms__note">{note}</span> : null}
      </div>
      <div className="recent-blooms__status-block">
        <span
          className={`recent-blooms__status recent-blooms__status--${item.listening_status}`}
        >
          {statusLabel(item.listening_status)}
        </span>
        <time className="muted" dateTime={item.occurred_at}>
          {formatTime(item.occurred_at)}
        </time>
      </div>
      <div className="recent-blooms__actions">
        <button
          type="button"
          aria-label={`Play ${item.title}`}
          disabled={actionsDisabled}
          onClick={() => onPlay(item.track_id)}
        >
          Play
        </button>
        <button
          type="button"
          aria-label={`Queue ${item.title}`}
          disabled={actionsDisabled}
          onClick={() => onQueue(item.track_id)}
        >
          Queue
        </button>
      </div>
    </li>
  );
}

export function HistoryPage() {
  const navigate = useNavigate();
  const [actionError, setActionError] = useState<string | null>(null);
  const [queueFeedback, setQueueFeedback] = useState<string | null>(null);

  const historyQuery = useQuery({
    queryKey: RECENT_BLOOMS_KEY,
    queryFn: () => apiClient.getRecentBlooms(),
  });
  const notesQuery = useQuery({
    queryKey: BLOOM_NOTES_QUERY_KEY,
    queryFn: () => apiClient.getNotes(),
  });
  const notesByTrack = new Map(
    (notesQuery.data?.items ?? []).map((note) => [note.track_id, note.body]),
  );

  const playMutation = useMutation({
    mutationFn: (trackId: string) => apiClient.play(trackId),
    onMutate: () => {
      setActionError(null);
      setQueueFeedback(null);
    },
    onSuccess: () => {
      void navigate("/player");
    },
    onError: (error) => {
      setActionError(actionErrorMessage(error, "play"));
    },
  });

  const queueMutation = useMutation({
    mutationFn: (trackId: string) => apiClient.queueTrack(trackId),
    onMutate: () => {
      setActionError(null);
      setQueueFeedback(null);
    },
    onSuccess: (_session, trackId) => {
      const title =
        historyQuery.data?.items.find((item) => item.track_id === trackId)
          ?.title ?? "Track";
      setQueueFeedback(`Queued ${title}.`);
    },
    onError: (error) => {
      setActionError(actionErrorMessage(error, "queue"));
    },
  });

  const isBusy = playMutation.isPending || queueMutation.isPending;

  const groups = useMemo(
    () => groupByDate(historyQuery.data?.items ?? []),
    [historyQuery.data?.items],
  );

  return (
    <PageCard
      eyebrow="Recent Blooms"
      title="Listening history"
      lede="Tracks you have played, completed, or skipped in the garden, newest blooms first."
    >
      {historyQuery.isLoading ? (
        <LoadingState label="Gathering recent blooms" />
      ) : null}

      {historyQuery.isError ? (
        <InlineAlert>
          Unable to load listening history. Please try again in a moment.
        </InlineAlert>
      ) : null}

      {historyQuery.isSuccess && groups.length === 0 ? (
        <EmptyState>
          No blooms yet. Play a demo track in the visual player to grow your
          listening history.
        </EmptyState>
      ) : null}

      {historyQuery.isSuccess && groups.length > 0 ? (
        <div className="recent-blooms">
          {notesQuery.isError ? (
            <InlineAlert>
              Listening history is here, but bloom notes could not be loaded.
            </InlineAlert>
          ) : null}
          {actionError ? <InlineAlert>{actionError}</InlineAlert> : null}
          {queueFeedback ? (
            <InlineAlert role="status">{queueFeedback}</InlineAlert>
          ) : null}
          {groups.map((group) => (
            <section key={group.key} className="recent-blooms__day">
              <h2 className="recent-blooms__day-heading">{group.heading}</h2>
              <ul className="recent-blooms__list">
                {group.items.map((item) => (
                  <BloomHistoryItem
                    key={item.id}
                    item={item}
                    note={notesByTrack.get(item.track_id) ?? null}
                    isBusy={isBusy}
                    onPlay={(trackId) => {
                      playMutation.mutate(trackId);
                    }}
                    onQueue={(trackId) => {
                      queueMutation.mutate(trackId);
                    }}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}
    </PageCard>
  );
}
