import assert from "node:assert/strict";
import test from "node:test";
import { cn, tw } from "../../src/utils.ts";

test("Geist typography survives color overrides and yields to a new size", () => {
  const badge = tw("ui-badge text-button-12 text-fg");
  assert.equal(cn(badge, "text-muted"), "ui-badge text-button-12 text-muted");
  assert.equal(cn(badge, "text-label-13-mono"), "ui-badge text-fg text-label-13-mono");
  for (const size of [tw("text-copy-14"), tw("text-heading-24")]) {
    assert.equal(cn(size, "text-muted/80"), `${size} text-muted/80`);
  }
});

test("caller utilities override defaults while preserving variant and component classes", () => {
  const base = tw("ui-icon size-icon-inline rounded-control p-0 hover:p-1");
  const overrides = tw("size-5 rounded-panel p-2");
  assert.equal(cn(base, false, undefined, overrides), "ui-icon hover:p-1 size-5 rounded-panel p-2");
  assert.equal(cn("size-5", "size-icon-control"), "size-icon-control");
});
