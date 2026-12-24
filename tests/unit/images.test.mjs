import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { imageTokens } from "../../src/main/history/images.mjs";
import { documentSummary, parseJsonl, serializeDocument, toolOutputTokens } from "../../src/main/history/rollout.mjs";
import { studioSummary } from "../../src/main/history/studio.mjs";
import { findUiEntry } from "../../src/main/history/ui-summary.mjs";

const raster = sharp({ create: { width: 641, height: 321, channels: 3, background: "#309090" } });
const png = (await raster.png().toBuffer()).toString("base64");
const jpeg = (await raster.jpeg().toBuffer()).toString("base64");
const image = { type: "input_image", image_url: `data:image/png;base64,${png}`, detail: "original" };

test("original images use 32-pixel patches and other images use the Codex fallback", async () => {
  assert.equal(imageTokens(image), 21 * 11);
  assert.equal(imageTokens({ ...image, image_url: `data:image/jpeg;base64,${jpeg}` }), 21 * 11);
  assert.equal(imageTokens({ ...image, detail: "high" }), 1844);
  assert.equal(imageTokens({ ...image, image_url: "data:image/png;base64,bad" }), 1844);
  assert.equal(imageTokens({ type: "input_image", file_id: "opaque", detail: "original" }), 10000);
  const large = await sharp({ create: { width: 3201, height: 3201, channels: 3, background: "black" } }).png().toBuffer();
  assert.equal(imageTokens({ ...image, image_url: `data:image/png;base64,${large.toString("base64")}` }), 10000);
  assert.equal(toolOutputTokens({ content_items: [image, { type: "input_text", text: "note" }] }), 232);
});

for (const compacted of [false, true]) {
  test(`summaries omit image bytes and previews preserve the source (compacted: ${compacted})`, async () => {
    const items = [
      { type: "message", role: "user", content: [image] },
      { type: "function_call", name: "view_image", call_id: "abc", arguments: "" },
      { type: "function_call_output", call_id: "abc", output: [
        { type: "input_text", text: "One tool result" }, image,
        { type: "image_url", image_url: { url: "https://example.invalid/missing.png" } },
        { type: "input_image", image_url: "data:image/png;base64,bad" },
      ] },
      { type: "image_generation_call", revised_prompt: "Teal", result: jpeg, encrypted_content: "PRIVATE" },
    ];
    const records = compacted
      ? [{ type: "compacted", payload: { replacement_history: items } }]
      : items.map(payload => ({ type: "response_item", payload }));
    records.unshift({ type: "session_meta", payload: { id: "images" } });
    const source = `${records.map(record => JSON.stringify(record)).join("\n")}\n`;
    const document = parseJsonl(Buffer.from(source));
    const summary = documentSummary(document);
    const ui = studioSummary(summary);
    assert.doesNotMatch(JSON.stringify(ui), /base64|PRIVATE|missing\.png/);
    const [message, tool, generated] = ui.entries;
    assert.deepEqual(ui.entries.map(e => e.imageCount), [1, 3, 1]);
    assert.deepEqual(ui.entries.map(e => Boolean(e.hasEncryptedContent)), [false, false, true]);
    assert.deepEqual(ui.entries.map(e => e.tokens), [231, 4 + 231 + 2 * 1844, 1845]);
    assert.equal(ui.contextStats.activeVisibleTokens, 231 + 3 + tool.tokens + 1845);
    assert.equal(tool.text, "One tool result");
    assert.equal(generated.text, "Teal");
    for (const entry of [message, tool, generated]) {
      assert.equal(entry.editable, false);
      const detail = await findUiEntry(summary, entry.id, document);
      const [first, ...fallbacks] = detail.thumbnails;
      assert.match(first.src, /^data:image\/webp;base64,/);
      const info = await sharp(Buffer.from(first.src.split(",")[1], "base64")).metadata();
      assert.ok(info.width <= 360 && info.height <= 240);
      assert.ok(fallbacks.every(thumb => thumb.src === null));
      assert.equal(detail.thumbnails.length, entry.imageCount);
    }
    assert.equal(serializeDocument(document), source);
  });
}
