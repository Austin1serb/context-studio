import assert from "node:assert/strict";
import test from "node:test";
import { TerminalWindow } from "@nebutra/icons";
import {
  applyDeletions, applyPatches, approxTokens, documentSummary, parseJsonl, serializeDocument,
} from "../../src/main/history/rollout.mjs";
import { studioSummary } from "../../src/main/history/studio.mjs";
import { classifyTool } from "../../src/main/history/tool-activity.mjs";
import { buildTimeline } from "../../src/renderer/editor/timeline.ts";
import { toolPresentation } from "../../src/renderer/editor/tool-presentation.ts";

const shell = cmd => ({ name: "exec_command", arguments: JSON.stringify({ cmd }) });
const code = input => classifyTool({ name: "exec", input });
const response = payload => ({ type: "response_item", payload });
const event = (type, fields) => ({ type: "event_msg", payload: { type, turn_id: "t", ...fields } });
function fixture(items, mode = "legacy") {
  const records = [{ type: "session_meta", payload: { id: "chat", history_mode: mode } }, ...items];
  const source = `${records.map((record, ordinal) => JSON.stringify({ ...record, ordinal })).join("\n")}\n`;
  const doc = parseJsonl(Buffer.from(source));
  const summary = studioSummary(documentSummary(doc));
  assert.equal(serializeDocument(doc), source);
  return { doc, summary, entries: summary.entries };
}

test("only consistent Codex metadata gives a shell command a more specific label", () => {
  for (const type of ["read", "list_files", "search"]) {
    assert.equal(classifyTool(shell("git status"), [{ type }, { type }]), type);
  }
  for (const cmd of ["git status", "npm test", "cat file", "ls", "rg word", "git status && npm test"]) {
    assert.equal(classifyTool(shell(cmd)), "command");
    assert.equal(classifyTool(shell(cmd), [{ type: "unknown" }]), "command");
  }
  assert.equal(classifyTool(shell("ls"), [{ type: "read" }, { type: "search" }]), "command");
  assert.equal(classifyTool({ name: "shell_command" }, [null]), "command");
  assert.equal(classifyTool({ type: "local_shell_call" }), "command");
  assert.equal(classifyTool({ name: "custom" }, [{ type: "read" }]), undefined);
});

test("Code Mode stays exec even for a single literal invocation", () => {
  for (const input of [
    'text((await tools.exec_command({cmd:"npm test"})).output)',
    'await tools.apply_patch("patch")', 'await tools.view_image({path:"image.png"})',
    'await tools.web__run({search_query:[{q:"term"}]})', "await tools.exec_command({cmd: build()})",
  ]) assert.equal(code(input), undefined);
  assert.equal(classifyTool({ name: "exec" }, [{ type: "read" }]), undefined);
});

test("direct tool names and structured web requests still identify actions", () => {
  for (const [name, activity] of [
    ["apply_patch", "edit"], ["read_file", "read"], ["list_dir", "list_files"], ["grep_files", "search"],
    ["view_image", "view_image"], ["image_gen__imagegen", "generate_image"], ["spawn_agent", "subagent"],
  ]) assert.equal(classifyTool({ name }), activity);
  const web = args => classifyTool({ name: "web__run", arguments: args });
  assert.equal(web({ search_query: [{ q: "term" }] }), "web_search");
  assert.equal(web(JSON.stringify({ open: [{ ref_id: "page" }] })), "open_page");
  assert.equal(web({ find: [{ ref_id: "page", pattern: "term" }] }), "find_in_page");
  assert.equal(web({ open: [{}], find: [{}] }), undefined);
  assert.equal(web("{"), undefined);
});

test("linked commands use their own metadata and fall back independently to the original name and icon", () => {
  const { entries } = fixture([
    event("task_started"),
    response({ type: "function_call", call_id: "a", ...shell("git status") }),
    event("item_completed", { item: { type: "CommandExecution", id: "other", parsed_cmd: [{ type: "list_files" }] } }),
    event("item_completed", { item: { type: "CommandExecution", id: "a", parsed_cmd: [{ type: "read" }] } }),
    response({ type: "function_call_output", call_id: "a", output: "file text" }),
    response({ type: "custom_tool_call", call_id: "b", name: "exec", input: 'await tools.exec_command({cmd:"cat file"})' }),
    response({ type: "custom_tool_call_output", call_id: "b", output: "file text" }),
    response({ type: "function_call", call_id: "c", name: "spawn_agent", arguments: "{}" }),
    response({ type: "function_call_output", call_id: "c", output: "agent" }),
    event("task_complete"),
  ], "paginated");
  assert.deepEqual(entries.map(entry => toolPresentation(entry).label), ["Read file", "exec", "Subagent"]);
  assert.equal(entries[1].toolName, "exec");
  assert.equal(toolPresentation(entries[1]).Icon, TerminalWindow);
  const unknown = { kind: "tool-output", toolName: "custom", toolActivity: "unrecognized" };
  assert.deepEqual(toolPresentation(unknown), { label: "custom", Icon: TerminalWindow });
  assert.equal(JSON.stringify(entries).includes("parsed_cmd"), false);
});

test("legacy commands use only unique same-turn events, including when the event follows the result", () => {
  const results = ["a", "b", "c"].flatMap(call_id => [
    response({ type: "function_call", call_id, name: "exec_command", arguments: "{}" }),
    response({ type: "function_call_output", call_id, output: "result" }),
  ]);
  const end = (call_id, turn_id = "t") => event("exec_command_end", {
    call_id, turn_id, parsed_cmd: [{ type: "search" }],
  });
  const { entries } = fixture([event("task_started"), ...results, end("a"), end("b", "other"), end("c"), end("c"), event("task_complete")]);
  assert.deepEqual(entries.map(entry => entry.toolActivity), ["search", "command", "command"]);
});

test("native actions appear once, without exposing image data or changing write targets", () => {
  const search = { type: "web_search_call", action: { type: "search", queries: ["one", "two"] } };
  const open = { type: "web_search_call", action: { type: "open_page", url: "https://example.org" } };
  const find = { type: "web_search_call", action: { type: "find_in_page", pattern: "needle", url: open.action.url } };
  const image = { type: "image_generation_call", revised_prompt: "A mountain", result: "PRIVATE_IMAGE", encrypted_content: "PRIVATE_STATE" };
  const call = { type: "custom_tool_call", name: "exec", call_id: "a", input: 'await tools.exec_command({cmd:"cat file"})' };
  const output = { type: "custom_tool_call_output", call_id: "a", output: "content" };
  const compact = [search, call, output, open];
  const { doc, summary, entries } = fixture([
    response(search), { type: "compacted", payload: { replacement_history: compact } },
    response(find), event("item_completed", { item: { type: "WebSearch", id: "find" } }), response(image),
  ]);
  assert.deepEqual(entries.map(entry => toolPresentation(entry).label),
    ["Web search", "exec", "Open webpage", "Find in page", "Generate image"]);
  assert.deepEqual(entries.map(entry => entry.text), ["one\ntwo", "content", open.action.url, "needle\nhttps://example.org", "A mountain"]);
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
  assert.doesNotMatch(JSON.stringify(summary), /PRIVATE_IMAGE|PRIVATE_STATE|cat file/);
  assert.equal(summary.tokenStats.allVisibleTokens, approxTokens(output.output));
  const actions = entries.filter(entry => entry.kind === "tool-activity");
  const estimate = [search, open, find].reduce((sum, item) => sum + approxTokens(JSON.stringify(item)), 0)
    + approxTokens(image.revised_prompt) + 1844;
  assert.equal(actions.at(-1).tokens, approxTokens(image.revised_prompt) + 1844);
  assert.equal(actions.at(-1).imageCount, 1);
  assert.equal(summary.contextStats.activeVisibleTokens, estimate + approxTokens(call.name) + approxTokens(call.input) + approxTokens(output.output));
  for (const action of actions) {
    assert.equal(action.editable || action.deletable, false);
    assert.throws(() => applyPatches(doc, [{ id: action.id, text: "changed" }]), /Unknown editable/);
    assert.throws(() => applyDeletions(doc, [action.id]), /Unknown deletable/);
  }
  const filter = q => buildTimeline(entries, false, { edits: new Map(), deletions: new Set() }, "tool-output", q);
  assert.deepEqual(filter("read file"), []);
  assert.equal(filter("exec")[0].history[0].entries[0], entries[1]);
  assert.equal(filter("web search")[0].history[0].entries[0], entries[0]);
  assert.equal(filter("needle")[0].activity[0], entries[3]);
  assert.equal(filter("")[0].history[0].total, 3);
});
