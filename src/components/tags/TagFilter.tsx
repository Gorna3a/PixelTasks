import { Tag as TagIcon } from "lucide-react";
import { cn } from "../../lib/cn";
import type { Tag } from "../../types";

interface TagFilterProps {
  tags: Tag[];
  selectedTagIds: string[];
  onChange: (tagIds: string[]) => void;
  label?: string;
}

export function TagFilter({ tags, selectedTagIds, onChange, label = "Tags" }: TagFilterProps) {
  if (tags.length === 0) return null;

  const toggle = (id: string) => {
    onChange(
      selectedTagIds.includes(id)
        ? selectedTagIds.filter((tagId) => tagId !== id)
        : [...selectedTagIds, id],
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Filter by ${label.toLowerCase()}`}>
      <span className="flex items-center gap-1.5 font-display text-[9px] uppercase tracking-[0.08em] text-muted">
        <TagIcon size={11} aria-hidden="true" />
        {label}
      </span>

      {tags.map((tag) => {
        const selected = selectedTagIds.includes(tag.id);
        return (
          <button
            key={tag.id}
            type="button"
            onClick={() => toggle(tag.id)}
            aria-pressed={selected}
            className={cn(
              "border-[2px] border-line px-2 py-1 font-mono text-[9px] uppercase tracking-[0.04em]",
              selected ? "bg-accent text-ink" : "bg-page text-muted hover:bg-surface-2",
            )}
          >
            #{tag.name}
          </button>
        );
      })}

      {selectedTagIds.length > 0 ? (
        <button
          type="button"
          onClick={() => onChange([])}
          className="font-display text-[8px] uppercase tracking-[0.08em] text-muted underline decoration-2 underline-offset-2 hover:text-ink"
        >
          Clear tags
        </button>
      ) : null}
    </div>
  );
}
