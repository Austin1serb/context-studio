import assert from "node:assert/strict";
import test from "node:test";
import { buildTimeline } from "../../src/renderer/editor/timeline.ts";

const clean = { edits: new Map(), deletions: new Set() };
function row(id, props) {
  return {
    id,
    role: "user",
    text: id,
    tokens: 10,
    kind: "message",
    inActiveContext: true,
    contextScope: "post-compact",
    ...props,
  };
}
const compact = { contextScope: "compact" };
const shared = { sharedLocked: true };

test("mixed history preserves each active entry once in its original position", () => {
  const entries = [
    row("original", { inActiveContext: false }),
    row("both", { ...compact, ...shared }),
    row("retained", compact),
    row("before fork", shared),
    row("local"),
    row("linked", shared),
    row("recent"),
  ];
  const blocks = buildTimeline(entries, false, clean, "all", "");
  const [first, second] = blocks;
  assert.deepEqual(first.history.map((group) => group.kind), ["compact", "shared"]);
  assert.equal(first.history[0].allShared, false);
  assert.equal(first.history[0].entries[0].sharedLocked, true);
  assert.equal(first.history[0].tokens, 20);
  assert.equal(second.history[0].kind, "shared");
  assert.deepEqual(
    blocks.flatMap(({ history, activity }) => [...history.flatMap((g) => g.entries), ...activity]),
    entries.slice(1),
  );
});

test("a whole-file error or a protected tool call does not turn activity into shared history", () => {
  const output = row("result", { kind: "tool-output", sharedDeleteLocked: true });
  const ordinary = buildTimeline([row("new"), output], false, clean, "all", "");
  assert.deepEqual(ordinary[0].history, []);
  assert.equal(ordinary[0].activity[1], output);
  const locked = buildTimeline([row("locked", shared)], true, clean, "all", "");
  assert.deepEqual(locked[0].history, []);
  assert.equal(locked[0].activity.length, 1);
});

test("filtering keeps stable group boundaries, including across hidden activity", () => {
  const entries = [
    row("first", shared),
    row("match one", shared),
    row("local"),
    row("match two", shared),
  ];
  const all = buildTimeline(entries, false, clean, "all", "");
  const hits = buildTimeline(entries, false, clean, "message", "MATCH");
  assert.deepEqual(hits.map((b) => b.history[0].id), all.map((b) => b.history[0].id));
  assert.deepEqual(hits[0].activity, []);
  assert.equal(hits[0].history[0].total, 2);
  assert.deepEqual(hits[0].history[0].entries, [entries[1]]);
  assert.deepEqual(buildTimeline(entries, false, clean, "tool-output", ""), []);
});

test("group totals include hidden drafts and omit tokens pending deletion", () => {
  const draft = { edits: new Map([["prompt", "🌲"]]), deletions: new Set(["output"]) };
  const entries = [
    row("prompt", compact),
    row("output", { ...compact, kind: "tool-output" }),
    row("kept", compact),
  ];
  const [block] = buildTimeline(entries, false, draft, "message", "🌲");
  const [group] = block.history;
  assert.deepEqual(group.entries, [entries[0]]);
  assert.equal(group.total, 3);
  assert.equal(group.tokens, 11);
  assert.equal(group.dirty, true);
  assert.deepEqual(buildTimeline(entries, false, draft, "all", "prompt"), []);
  const removed = buildTimeline(entries, false, { ...clean, deletions: draft.deletions }, "all", "");
  assert.equal(removed[0].history[0].dirty, true);
  assert.equal(removed[0].history[0].tokens, 20);
});

test("history-only conversations and large compacted groups retain complete counts", () => {
  const entries = Array.from({ length: 96 }, (_, i) => row(String(i), { ...compact, ...shared }));
  const [block] = buildTimeline(entries, false, clean, "all", "");
  assert.deepEqual(block.activity, []);
  assert.equal(block.history.length, 1);
  assert.equal(block.history[0].allShared, true);
  assert.equal(block.history[0].total, 96);
  assert.equal(block.history[0].tokens, 960);
  const [withActivity] = buildTimeline([...entries, row("now")], false, clean, "all", "");
  assert.equal(withActivity.activity[0].id, "now");
});
