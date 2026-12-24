import assert from "node:assert/strict";
import test from "node:test";
import { groupThreads } from "../../src/renderer/sidebar/group-threads.ts";

const parent = { threadId: "root", title: "Review release", mtimeMs: 10 };
const older = { parentThreadId: "root", title: "Review docs", mtimeMs: 11 };
const newer = { parentThreadId: "root", title: "Check builds", mtimeMs: 12 };
const other = { threadId: "other", title: "Planning", parentThreadId: "missing", mtimeMs: 13 };
const items = [other, older, newer, parent];

test("sidebar keeps root order, includes orphaned threads and sorts children newest first", () => {
  const groups = groupThreads(items, " ");
  assert.deepEqual(groups.map(({ root }) => root), [other, parent]);
  assert.deepEqual(groups[1].visibleSubagents, [newer, older]);
  assert.equal(groups[1].hasMatchingChild, false);
});

test("a child-only match keeps its parent and the full count but filters the visible list", () => {
  const groups = groupThreads(items, "  DOCS ");
  assert.equal(groups.length, 1);
  const [group] = groups;
  assert.equal(group.root, parent);
  assert.deepEqual(group.subagents, [newer, older]);
  assert.deepEqual(group.visibleSubagents, [older]);
  assert.equal(group.hasMatchingChild, true);
});

test("parent matches keep all children and only auto-expand for matching children", () => {
  const [parentOnly] = groupThreads(items, "release");
  assert.deepEqual(parentOnly.visibleSubagents, [newer, older]);
  assert.equal(parentOnly.hasMatchingChild, false);
  const [both] = groupThreads(items, "review");
  assert.deepEqual(both.visibleSubagents, [newer, older]);
  assert.equal(both.hasMatchingChild, true);
  assert.deepEqual(groupThreads(items, "no matching threads"), []);
});
