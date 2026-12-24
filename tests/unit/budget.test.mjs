import assert from "node:assert/strict";
import test from "node:test";
import { calculateBudget, matchesEntryFilter } from "../../src/renderer/editor/budget.ts";

const message = { id: "prompt", kind: "message", tokens: 8 };
const output = { id: "result", kind: "tool-output", tokens: 32 };
const summary = {
  entries: [message, output],
  tokenStats: { allVisibleTokens: 200 },
  contextStats: { activeVisibleTokens: 60 },
  meta: { contextWindow: 100 },
};

test("message filters include message parts and exclude tool results", () => {
  assert.ok(matchesEntryFilter(message, "message"));
  assert.ok(matchesEntryFilter({ kind: "message-part" }, "message"));
  assert.ok(!matchesEntryFilter(output, "message"));
  assert.ok(matchesEntryFilter(output, "tool-output"));
  assert.ok(matchesEntryFilter(output, "all"));
});

test("active and full-history estimates include drafts across filters", () => {
  const edits = new Map([[message.id, "🌿"]]);
  const deletions = new Set([output.id]);
  const budget = calculateBudget(summary, edits, deletions);
  assert.equal(budget.delta, -39);
  assert.equal(budget.projected, 21);
  assert.equal(budget.historyEdited, 161);
  assert.equal(budget.percent, 21);
});

test("measured input and model limit override fallback estimates", () => {
  const measured = { ...summary, usage: { input: 300, model_context_window: 600 } };
  const budget = calculateBudget(measured, new Map(), new Set());
  assert.equal(budget.projected, 300);
  assert.equal(budget.percent, 50);
  assert.equal(budget.historyEdited, 200);
});
