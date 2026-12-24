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

function tool(id, toolName, props) {
  return row(id, { kind: "tool-output", role: "tool", toolName, ...props });
}

test("Editable shows only text that can be changed, including drafts and delete-locked outputs", () => {
  const prompt = row("prompt", { editable: true });
  const result = tool("result", "exec", { editable: true, sharedDeleteLocked: true });
  const entries = [
    row("protected", { ...shared, editable: false }),
    prompt,
    row("delete-only", { kind: "reasoning", editable: false, deletable: true }),
    result,
    tool("image", "js", { imageCount: 1, editable: false }),
    tool("removed", "wait", { editable: true }),
  ];
  const draft = { edits: new Map([["prompt", "Revised"]]), deletions: new Set(["removed"]) };
  const [block] = buildTimeline(entries, false, draft, "editable", "");
  assert.deepEqual(block.history, []);
  assert.deepEqual(block.activity, [prompt, result]);
  assert.deepEqual(buildTimeline(entries, false, draft, "editable", "revised")[0].activity, [prompt]);
  assert.deepEqual(buildTimeline(entries, false, draft, "editable", "removed"), []);
});

test("Editable keeps editable compacted text and the full group totals", () => {
  const prompt = row("prompt", { ...compact, editable: true });
  const entries = [row("locked", { ...compact, editable: false }), prompt];
  const [block] = buildTimeline(entries, false, clean, "editable", "");
  assert.deepEqual(block.history[0].entries, [prompt]);
  assert.equal(block.history[0].total, 2);
  assert.equal(block.history[0].tokens, 20);
});

test("only runs of three or more generic tool outputs collapse in place", () => {
  const run = [tool("a", "exec"), tool("b", "js"), tool("c", "wait")];
  const entries = [
    row("before"),
    ...run,
    tool("read", "exec", { toolActivity: "read" }),
    tool("d", "js"),
    tool("e", "exec"),
    tool("other", "custom"),
    tool("f", "js"),
    row("after"),
  ];
  const [{ activity }] = buildTimeline(entries, false, clean, "all", "");
  const group = activity[1];
  assert.equal(group.kind, "tools");
  assert.equal(group.imageCount, 0);
  assert.equal(group.allShared, false);
  assert.deepEqual(group.entries, run);
  assert.deepEqual(activity, [entries[0], group, ...entries.slice(4)]);
  const [tools] = buildTimeline(entries, false, clean, "tool-output", "");
  assert.deepEqual(tools.activity, entries.slice(1, -1));
});

test("search preserves tool group identity, image totals and edits across hidden rows", () => {
  const entries = [
    tool("first", "exec", { imageCount: 1 }),
    tool("second", "js", { imageCount: 2 }),
    tool("removed", "wait"),
    row("interruption", { kind: "reasoning" }),
    tool("last", "js"),
  ];
  const draft = { edits: new Map([["second", "test"]]), deletions: new Set(["removed"]) };
  const [all] = buildTimeline(entries, false, draft, "all", "");
  const [hits] = buildTimeline(entries, false, draft, "all", "js");
  const [group, last] = hits.activity;
  assert.equal(group.id, all.activity[0].id);
  assert.equal(group.total, 3);
  assert.equal(group.tokens, 11);
  assert.equal(group.dirty, true);
  assert.equal(group.imageCount, 3);
  assert.deepEqual(group.entries, [entries[1]]);
  assert.equal(last, entries[4]);
  assert.deepEqual(buildTimeline(entries, false, draft, "all", "missing"), []);
});

test("tool runs stop at history boundaries without nesting or losing activity", () => {
  const run = (id, props) => ["js", "exec", "wait"].map((name) => tool(id + name, name, props));
  const entries = [...run("old", compact), ...run("one"), ...run("fork", shared), ...run("two")];
  const blocks = buildTimeline(entries, false, clean, "all", "");
  assert.deepEqual(blocks.map((b) => b.history[0].kind), ["compact", "shared"]);
  assert.deepEqual(blocks.map((b) => b.activity[0].kind), ["tools", "tools"]);
  assert.deepEqual(
    blocks.flatMap((b) => [...b.history, ...b.activity].flatMap((g) => g.entries)),
    entries,
  );
});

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
