import type { ReactNode } from "react";
import { Badge } from "../ui/Badge";
import type { Tag } from "../../types";

interface TaskTagListProps {
  tagIds: string[];
  tags: Tag[];
  className?: string;
}

export function TaskTagList({ tagIds, tags, className }: TaskTagListProps): ReactNode {
  if (tagIds.length === 0 || tags.length === 0) return null;

  const byId = new Map(tags.map((tag) => [tag.id, tag]));
  const resolved = tagIds
    .map((id) => byId.get(id))
    .filter((tag): tag is Tag => tag !== undefined);

  if (resolved.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className ?? ""}`}>
      {resolved.map((tag) => (
        <Badge key={tag.id} tone="outline">
          #{tag.name}
        </Badge>
      ))}
    </div>
  );
}
