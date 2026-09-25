import type { Track } from "../../api/types";
import { useBloomLists } from "../../player/useBloomLists";
import { BloomListsPanel } from "./BloomListsPanel";

interface BloomListsSectionProps {
  tracks: Track[];
  onPlay: (trackId: string) => void;
  onQueue: (trackId: string) => void;
}

export function BloomListsSection({
  tracks,
  onPlay,
  onQueue,
}: BloomListsSectionProps) {
  const bloomLists = useBloomLists();

  return (
    <BloomListsPanel
      playlists={bloomLists.playlists}
      selectedId={bloomLists.selectedId}
      selectedPlaylist={bloomLists.selectedPlaylist}
      tracks={tracks}
      isLoading={bloomLists.isLoading}
      isDetailLoading={bloomLists.isDetailLoading}
      isError={bloomLists.isError}
      isDetailError={bloomLists.isDetailError}
      actionError={bloomLists.actionError}
      isCreating={bloomLists.isCreating}
      isRenaming={bloomLists.isRenaming}
      isAdding={bloomLists.isAdding}
      isDeleting={bloomLists.isDeleting}
      isRemoving={bloomLists.isRemoving}
      onSelect={bloomLists.selectPlaylist}
      onCreate={bloomLists.createPlaylist}
      onRename={bloomLists.renamePlaylist}
      onDelete={bloomLists.deletePlaylist}
      onAddTrack={bloomLists.addTrack}
      onRemoveTrack={bloomLists.removeTrack}
      onPlay={onPlay}
      onQueue={onQueue}
    />
  );
}
