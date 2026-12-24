import assert from "node:assert/strict";
import test from "node:test";
import { documentSummary, parseJsonl } from "../../src/main/history/rollout.mjs";
import { studioSummary } from "../../src/main/history/studio.mjs";
import { compactUiSummary, findUiEntry } from "../../src/main/history/ui-summary.mjs";

test("reports encryption independently of readable text, edit permissions and token estimates", () => {
  const reasoning = (encrypted_content) => ({
    type: "reasoning", summary: [{ type: "summary_text", text: "Checking changes" }], encrypted_content,
  });
  const records = [
    { type: "session_meta", payload: { id: "statuses" } },
    { type: "compacted", payload: { replacement_history: [
      reasoning("PRIVATE"), reasoning(""), { type: "compaction", encrypted_content: "PRIVATE" },
    ] } },
    { type: "response_item", payload: reasoning("PRIVATE") },
    { type: "response_item", payload: reasoning() },
  ];
  const doc = parseJsonl(Buffer.from(records.map(record => JSON.stringify(record)).join("\n")));
  const summary = studioSummary(documentSummary(doc));
  assert.deepEqual(summary.entries.map(entry => Boolean(entry.hasEncryptedContent)), [true, false, true, true, false]);
  assert.doesNotMatch(JSON.stringify(summary), /PRIVATE|encrypted_content/);
  const [compact, plain, state, current] = summary.entries;
  assert.equal(compact.tokens, plain.tokens);
  assert.equal(state.deletable, false);
  assert.equal(current.text, "Checking changes");
  assert.equal(current.editable, false);
  assert.equal(current.deletable, true);
});

test("omits large locked entry text from the initial UI payload", async () => {
  const text = "x".repeat(100_000);
  const summary = { entries: [{ id: "large", text, editable: false, tokens: 25_000 }, { id: "edit", text, editable: true }] };
  const compact = compactUiSummary(summary);
  assert.equal(compact.entries[0].textOmitted, true);
  assert.equal(compact.entries[0].text.length, 2_000);
  assert.equal(compact.entries[0].tokens, 25_000);
  assert.equal(compact.entries[1].text.length, text.length);
  assert.deepEqual(await findUiEntry(summary, "large"), { id: "large", text });
});

test("literal image URLs stay text and the placeholder cannot replace the original", async () => {
  const text = `before data:image/png;base64,${"A".repeat(30_000)} after`;
  const summary = { entries: [{ id: "tool", text, editable: true, tokens: 7509 }] };
  const [preview] = compactUiSummary(summary).entries;
  assert.equal(preview.text, "before [image] after");
  assert.equal(preview.textOmitted, true);
  assert.equal(preview.tokens, 7509);
  assert.equal((await findUiEntry(summary, "tool")).text, text);
});
