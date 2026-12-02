import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";

import { usePlaybackMode } from "../../player/PlaybackModeContext";
import { usePlayer } from "../../player/usePlayer";

/**
 * Starts demo playback when the player is opened with ?play=<trackId>
 * (e.g. Replay from Recent Blooms).
 */
export function PlayTrackFromQuery() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { mode, setMode } = usePlaybackMode();
  const { playTrack, session, isLoading, isError } = usePlayer();
  const pendingPlayTrackId = searchParams.get("play");
  const startedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pendingPlayTrackId) {
      startedForRef.current = null;
      return;
    }
    if (mode !== "demo") {
      setMode("demo");
    }
  }, [mode, pendingPlayTrackId, setMode]);

  useEffect(() => {
    if (
      !pendingPlayTrackId ||
      mode !== "demo" ||
      isLoading ||
      isError ||
      !session
    ) {
      return;
    }
    if (startedForRef.current === pendingPlayTrackId) {
      return;
    }

    startedForRef.current = pendingPlayTrackId;
    const trackId = pendingPlayTrackId;

    void playTrack(trackId).finally(() => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (next.get("play") === trackId) {
            next.delete("play");
          }
          return next;
        },
        { replace: true },
      );
    });
  }, [
    isError,
    isLoading,
    mode,
    pendingPlayTrackId,
    playTrack,
    session,
    setSearchParams,
  ]);

  return null;
}
