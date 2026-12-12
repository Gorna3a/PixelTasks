import { useState, type FormEvent } from "react";
import { Check, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import type { Tag } from "../../types";

interface TagManagerProps {
  tags: Tag[];
  tagError: string | null;
  saveError: string | null;
  onCreate: (name: string) => Promise<unknown>;
  onRename: (id: string, name: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
  onClearError: () => void;
}

export function TagManager({
  tags,
  tagError,
  saveError,
  onCreate,
  onRename,
  onDelete,
  onClearError,
}: TagManagerProps) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const created = await onCreate(newName);
    setPending(false);
    if (created) setNewName("");
  };

  const startEditing = (tag: Tag) => {
    setEditingId(tag.id);
    setEditingName(tag.name);
    setConfirmingDeleteId(null);
    onClearError();
  };

  const saveEditing = async (id: string) => {
    if (pending) return;
    setPending(true);
    const ok = await onRename(id, editingName);
    setPending(false);
    if (ok) {
      setEditingId(null);
      setEditingName("");
    }
  };

  const handleDelete = async (id: string) => {
    if (pending) return;
    setPending(true);
    await onDelete(id);
    setPending(false);
    setConfirmingDeleteId(null);
  };

  return (
    <div className="pixel-panel bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="section-label flex items-center gap-1.5">
          <Tags size={12} aria-hidden="true" />
          Tags
        </p>
        <span className="font-display text-[9px] uppercase tracking-[0.08em] text-muted">
          {tags.length} stored
        </span>
      </div>

      <form className="mt-3 flex gap-2" onSubmit={handleCreate}>
        <input
          type="text"
          value={newName}
          onChange={(event) => {
            setNewName(event.target.value);
            if (tagError) onClearError();
          }}
          placeholder="New tag name"
          aria-label="New tag name"
          autoComplete="off"
          className="min-w-0 flex-1 border-[3px] border-line bg-page px-2 py-2 font-mono text-[10px] uppercase placeholder:text-muted"
        />
        <Button variant="quiet" type="submit" className="shrink-0" disabled={pending}>
          <Plus size={13} aria-hidden="true" />
          Add
        </Button>
      </form>

      {tagError ? (
        <p role="alert" className="mt-2 border-[3px] border-line bg-yellow px-2 py-1.5 font-display text-[8px] uppercase tracking-[0.06em] text-ink">
          {tagError}
        </p>
      ) : null}

      {saveError ? (
        <p role="alert" className="mt-2 border-[3px] border-line bg-yellow px-2 py-1.5 font-display text-[8px] uppercase tracking-[0.06em] text-ink">
          {saveError}
        </p>
      ) : null}

      {tags.length === 0 ? (
        <p className="mt-3 border-[3px] border-line bg-page px-3 py-2 text-[11px] text-muted">
          No tags yet. Create labels like <span className="font-mono uppercase">work</span> or{" "}
          <span className="font-mono uppercase">errands</span> and assign them to tasks.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {tags.map((tag) => (
            <li key={tag.id} className="border-[3px] border-line bg-page">
              {editingId === tag.id ? (
                <div className="flex items-center gap-1.5 p-1.5">
                  <input
                    type="text"
                    value={editingName}
                    onChange={(event) => setEditingName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void saveEditing(tag.id);
                      }
                      if (event.key === "Escape") setEditingId(null);
                    }}
                    aria-label={`Rename ${tag.name}`}
                    autoFocus
                    className="min-w-0 flex-1 border-[2px] border-line bg-surface px-2 py-1 font-mono text-[10px] uppercase"
                  />
                  <IconButton label={`Save tag ${tag.name}`} onClick={() => void saveEditing(tag.id)}>
                    <Check size={13} aria-hidden="true" />
                  </IconButton>
                  <IconButton label="Cancel rename" onClick={() => setEditingId(null)}>
                    <X size={13} aria-hidden="true" />
                  </IconButton>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2 py-1.5">
                  <span className="min-w-0 flex-1 truncate font-mono text-[10px] uppercase tracking-[0.04em]">
                    #{tag.name}
                  </span>
                  <IconButton label={`Rename tag ${tag.name}`} onClick={() => startEditing(tag)}>
                    <Pencil size={12} aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={`Delete tag ${tag.name}`}
                    onClick={() => setConfirmingDeleteId(tag.id)}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </IconButton>
                </div>
              )}

              {confirmingDeleteId === tag.id ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t-[2px] border-line bg-surface-2 px-2 py-1.5">
                  <span className="font-display text-[8px] uppercase tracking-[0.06em] text-muted">
                    Delete tag? Tasks are kept.
                  </span>
                  <div className="flex gap-1.5">
                    <Button
                      variant="quiet"
                      className="px-2 py-1 text-[8px]"
                      onClick={() => setConfirmingDeleteId(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      className="px-2 py-1 text-[8px]"
                      onClick={() => void handleDelete(tag.id)}
                      disabled={pending}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.04em] text-muted">
        Deleting a tag removes it from tasks // tasks stay intact
      </p>
    </div>
  );
}
