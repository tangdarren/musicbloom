import { useId, useState, type FormEvent } from "react";

import { InlineAlert } from "../InlineAlert";

export const BLOOM_NOTE_MAX_LENGTH = 280;

interface BloomNoteEditorProps {
  trackTitle: string;
  savedBody: string;
  isLoading: boolean;
  isError: boolean;
  isSaving: boolean;
  actionError: string | null;
  onSave: (body: string) => void;
  onClear: () => void;
}

export function BloomNoteEditor({
  trackTitle,
  savedBody,
  isLoading,
  isError,
  isSaving,
  actionError,
  onSave,
  onClear,
}: BloomNoteEditorProps) {
  const fieldId = useId();
  const hintId = useId();
  const [draft, setDraft] = useState(savedBody);

  const trimmed = draft.trim();
  const unchanged = trimmed === savedBody.trim();
  const canSave = trimmed.length > 0 && !unchanged && !isLoading && !isError && !isSaving;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave) {
      return;
    }
    onSave(trimmed);
  };

  return (
    <form className="bloom-note" onSubmit={submit}>
      <div className="bloom-note__heading">
        <label htmlFor={fieldId}>Bloom note</label>
        <span id={hintId} className="muted">
          {draft.length}/{BLOOM_NOTE_MAX_LENGTH}
        </span>
      </div>
      <p className="muted bloom-note__hint">
        A short note for {trackTitle}, saved with this track.
      </p>

      {isError ? (
        <InlineAlert>
          Unable to load the bloom note for this track. Please try again in a
          moment.
        </InlineAlert>
      ) : (
        <textarea
          id={fieldId}
          value={draft}
          maxLength={BLOOM_NOTE_MAX_LENGTH}
          rows={3}
          disabled={isLoading || isSaving}
          aria-describedby={hintId}
          placeholder="What did this listen feel like?"
          onChange={(event) => {
            setDraft(event.target.value);
          }}
        />
      )}

      {actionError ? <InlineAlert>{actionError}</InlineAlert> : null}

      <div className="bloom-note__actions">
        <button type="submit" className="button button--primary" disabled={!canSave}>
          {isSaving ? "Saving note" : "Save note"}
        </button>
        <button
          type="button"
          className="button button--secondary"
          disabled={isSaving || isLoading || (!savedBody && draft.length === 0)}
          onClick={() => {
            if (savedBody) {
              onClear();
              return;
            }
            setDraft("");
          }}
        >
          {savedBody ? "Remove note" : "Clear note"}
        </button>
      </div>
    </form>
  );
}
