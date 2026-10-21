import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "../api/client";
import type { TrackNoteItem } from "../api/types";

export const BLOOM_NOTES_QUERY_KEY = ["bloom-notes"] as const;

function errorMessage(error: unknown): string | null {
  if (!error) {
    return null;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return "Unable to save this bloom note.";
}

export function useBloomNotes() {
  const queryClient = useQueryClient();
  const notesQuery = useQuery({
    queryKey: BLOOM_NOTES_QUERY_KEY,
    queryFn: () => apiClient.getNotes(),
  });

  const invalidateNotes = async () => {
    await queryClient.invalidateQueries({ queryKey: BLOOM_NOTES_QUERY_KEY });
  };

  const saveNote = useMutation({
    mutationFn: ({ trackId, body }: { trackId: string; body: string }) =>
      apiClient.saveNote(trackId, body),
    onSettled: invalidateNotes,
  });

  const deleteNote = useMutation({
    mutationFn: (trackId: string) => apiClient.deleteNote(trackId),
    onSettled: invalidateNotes,
  });

  const noteFor = (trackId: string): TrackNoteItem | null =>
    notesQuery.data?.items.find((item) => item.track_id === trackId) ?? null;

  return {
    notes: notesQuery.data?.items ?? [],
    isLoading: notesQuery.isLoading,
    isError: notesQuery.isError,
    noteFor,
    saveNote: (trackId: string, body: string) => {
      saveNote.mutate({ trackId, body });
    },
    deleteNote: (trackId: string) => {
      deleteNote.mutate(trackId);
    },
    isSaving: saveNote.isPending || deleteNote.isPending,
    actionError: errorMessage(saveNote.error ?? deleteNote.error),
  };
}
