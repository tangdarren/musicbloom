import { QueryClient } from "@tanstack/react-query";

import type { PlayerSession } from "../api/types";

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

export function createIdlePlayerSession(
  overrides: Partial<PlayerSession> = {},
): PlayerSession {
  return {
    state: "stopped",
    active_track: null,
    queue: [],
    queue_index: null,
    volume: { level: 0.8 },
    shuffle: false,
    repeat_mode: "off",
    ...overrides,
  };
}
