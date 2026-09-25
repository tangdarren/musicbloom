import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { apiClient } from "../api/client";
import type { PlaylistDetail, PlaylistSummary } from "../api/types";

export const BLOOM_LISTS_QUERY_KEY = ["playlists"] as const;

export function useBloomLists() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const listsQuery = useQuery({
    queryKey: BLOOM_LISTS_QUERY_KEY,
    queryFn: () => apiClient.getPlaylists(),
  });

  const detailQuery = useQuery({
    queryKey: [...BLOOM_LISTS_QUERY_KEY, selectedId],
    queryFn: () => {
      if (selectedId === null) {
        throw new Error("No bloom list selected");
      }
      return apiClient.getPlaylist(selectedId);
    },
    enabled: selectedId !== null,
  });

  const invalidateBloomLists = async () => {
    await queryClient.invalidateQueries({ queryKey: BLOOM_LISTS_QUERY_KEY });
  };

  const createPlaylist = useMutation({
    mutationFn: (name: string) => apiClient.createPlaylist(name),
    onSuccess: async (playlist: PlaylistDetail) => {
      setSelectedId(playlist.id);
      await invalidateBloomLists();
    },
  });

  const renamePlaylist = useMutation({
    mutationFn: (input: { playlistId: number; name: string }) =>
      apiClient.renamePlaylist(input.playlistId, input.name),
    onSuccess: invalidateBloomLists,
  });

  const deletePlaylist = useMutation({
    mutationFn: (playlistId: number) => apiClient.deletePlaylist(playlistId),
    onSuccess: async (_result, playlistId) => {
      setSelectedId((current) => (current === playlistId ? null : current));
      await invalidateBloomLists();
    },
  });

  const addTrack = useMutation({
    mutationFn: (input: { playlistId: number; trackId: string }) =>
      apiClient.addPlaylistTrack(input.playlistId, input.trackId),
    onSuccess: invalidateBloomLists,
  });

  const removeTrack = useMutation({
    mutationFn: (input: { playlistId: number; trackId: string }) =>
      apiClient.removePlaylistTrack(input.playlistId, input.trackId),
    onSuccess: invalidateBloomLists,
  });

  const playlists: PlaylistSummary[] = listsQuery.data?.items ?? [];
  const selectedPlaylist =
    selectedId !== null ? (detailQuery.data ?? null) : null;

  let actionError: string | null = null;
  if (createPlaylist.isError) {
    actionError = "Unable to create that bloom list. Try a different name.";
  } else if (renamePlaylist.isError) {
    actionError = "Unable to rename that bloom list. Try a different name.";
  }

  return {
    playlists,
    selectedId,
    selectedPlaylist,
    isLoading: listsQuery.isLoading,
    isDetailLoading: selectedId !== null && detailQuery.isLoading,
    isError: listsQuery.isError,
    isDetailError: selectedId !== null && detailQuery.isError,
    actionError,
    isCreating: createPlaylist.isPending,
    isRenaming: renamePlaylist.isPending,
    isAdding: addTrack.isPending,
    isDeleting: (playlistId: number) =>
      deletePlaylist.isPending && deletePlaylist.variables === playlistId,
    isRemoving: (trackId: string) =>
      removeTrack.isPending && removeTrack.variables?.trackId === trackId,
    selectPlaylist: (playlistId: number) => {
      setSelectedId((current) => (current === playlistId ? null : playlistId));
    },
    createPlaylist: (name: string) => {
      createPlaylist.mutate(name);
    },
    renamePlaylist: (playlistId: number, name: string) => {
      renamePlaylist.mutate({ playlistId, name });
    },
    deletePlaylist: (playlistId: number) => {
      deletePlaylist.mutate(playlistId);
    },
    addTrack: (playlistId: number, trackId: string) => {
      addTrack.mutate({ playlistId, trackId });
    },
    removeTrack: (playlistId: number, trackId: string) => {
      removeTrack.mutate({ playlistId, trackId });
    },
  };
}
