import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";

import { usePlaybackMode } from "../../player/PlaybackModeContext";
import { usePlayer } from "../../player/usePlayer";

/** Starts demo playback when opened with `?play=<trackId>`. */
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
      !session ||
      startedForRef.current === pendingPlayTrackId
    ) {
      return;
    }

    startedForRef.current = pendingPlayTrackId;
    const trackId = pendingPlayTrackId;

    void playTrack(trackId).finally(() => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete("play");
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
