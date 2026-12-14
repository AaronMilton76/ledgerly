import { Badge } from "@/components/ui/badge";

/** A category name with its colour dot. */
export function CategoryBadge({ name, color }: { name: string; color: string }) {
  return (
    <Badge variant="outline" className="gap-1.5">
      <span className="size-2 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      {name}
    </Badge>
  );
}
