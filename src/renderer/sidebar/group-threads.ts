import type { Rollout } from "../../shared/studio";

export interface ThreadGroupData {
  root: Rollout;
  subagents: Rollout[];
  visibleSubagents: Rollout[];
  hasMatchingChild: boolean;
}

function matches(item: Rollout, query: string) {
  return [
    item.title,
    item.path,
    item.cwd,
    item.threadId,
    item.agentNickname,
    item.agentPath,
    item.isFork ? "Forked" : item.inheritsHistory ? "Inherited" : "",
    item.sharedRange?.error ? "Read-only" : item.sharedRange ? "Shared" : "",
  ]
    .join(" ")
    .toLowerCase()
    .includes(query);
}

export function groupThreads(items: Rollout[], search: string): ThreadGroupData[] {
  const query = search.trim().toLowerCase();
  const byId = new Set(items.map((item) => item.threadId));
  const children = new Map<string, Rollout[]>();
  const roots: Rollout[] = [];
  for (const item of items) {
    const parent = item.parentThreadId;
    if (parent && byId.has(parent)) {
      const group = children.get(parent) ?? [];
      group.push(item);
      children.set(parent, group);
    } else roots.push(item);
  }
  const groups: ThreadGroupData[] = [];
  for (const root of roots) {
    const subagents = (children.get(root.threadId ?? "") ?? []).sort(
      (a, b) => b.mtimeMs - a.mtimeMs,
    );
    const matching = query ? subagents.filter((child) => matches(child, query)) : [];
    const showAll = !query || matches(root, query);
    if (!showAll && !matching.length) continue;
    groups.push({
      root,
      subagents,
      visibleSubagents: showAll ? subagents : matching,
      hasMatchingChild: matching.length > 0,
    });
  }
  return groups;
}
