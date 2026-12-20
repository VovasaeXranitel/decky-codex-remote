import type { TranscriptItem } from "./model";

export function activityGroups(items: TranscriptItem[], boundary?: string) {
  const groups: TranscriptItem[][] = [];
  for (const item of items) {
    if (item.kind === "reasoning" && !item.body.trim()) continue;
    const group = groups[groups.length - 1];
    const prev = group?.[group.length - 1];
    if (prev?.kind === "command" && item.kind === "command" && prev.status === "completed"
        && item.status === "completed" && prev.id !== boundary) group.push(item);
    else groups.push([item]);
  }
  return groups;
}
