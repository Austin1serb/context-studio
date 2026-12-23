import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const binary = "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex";
const electron = process.argv[2] === "--electron";
assert.equal(process.argv.length, electron ? 3 : 2, "Usage: node scripts/check-codex.mjs [--electron]");
assert.ok(process.platform === "darwin" && fs.existsSync(binary), "Requires ChatGPT for Mac at " + binary);
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "studio-codex-")));
const root = path.join(home, ".codex");
// Whitelist environment variables. Never inherit credentials, live history or backup paths.
const env = { HOME: home, CODEX_HOME: root, TMPDIR: path.join(home, "tmp"), PATH: "/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin", LANG: "en_US.UTF-8" };
const sandbox = "/usr/bin/sandbox-exec";
const args = ["-p", '(version 1)(allow default)(deny network*)(allow network-outbound (remote ip "localhost:*"))', binary];
function run(...cmd) {
  const result = promisify(execFile)(sandbox, [...args, ...cmd], { cwd: home, env, timeout: 20000 });
  result.child.stdin.end(); // codex exec waits for EOF before sending the prompt.
  return result;
}
const message = text => ({ type: "message", role: "assistant", phase: "final_answer",
  content: [{ type: "output_text", text }] });

let sequence = 0;
const responses = [], inputs = [];
const mock = http.createServer(async (req, res) => {
  if (req.url !== "/v1/responses" || !responses.length) return res.writeHead(404).end();
  let body = "";
  for await (const chunk of req.setEncoding("utf8")) body += chunk;
  inputs.push(JSON.parse(body).input);
  const output = responses.shift().map(item => ({ id: "msg_" + ++sequence, ...item }));
  const response = { id: "resp_" + sequence, object: "response", created_at: Math.floor(Date.now() / 1000) };
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (type, data) => res.write("event: " + type + "\ndata: " + JSON.stringify({ type, ...data }) + "\n\n");
  send("response.created", { response: { ...response, status: "in_progress", output: [] } });
  output.forEach((item, output_index) => {
    send("response.output_item.added", { item, output_index });
    send("response.output_item.done", { item, output_index });
  });
  send("response.completed", { response: { ...response, status: "completed", output } });
  res.end();
});

// A fresh process per read avoids testing cached transcript state.
async function rpc(method, params) {
  const proc = spawn(sandbox, [...args, "app-server"], { cwd: home, env, timeout: 15000, stdio: ["pipe", "pipe", "inherit"] });
  const closed = once(proc, "close");
  const lines = createInterface({ input: proc.stdout })[Symbol.asyncIterator]();
  const send = data => proc.stdin.write(JSON.stringify(data) + "\n");
  async function ask(id, method, params) {
    send({ id, method, params });
    while (true) {
      const line = await lines.next();
      assert.ok(!line.done, "app-server stopped during " + method);
      const reply = JSON.parse(line.value);
      if (reply.id !== id) continue;
      assert.ok(!reply.error, method + " " + JSON.stringify(reply.error));
      return reply.result;
    }
  }
  try {
    const init = await ask(1, "initialize", { clientInfo: { name: "studio_check", version: "1" }, capabilities: { experimentalApi: true } });
    assert.equal(fs.realpathSync(init.codexHome), root);
    send({ method: "initialized", params: {} });
    return await ask(2, method, params);
  } finally {
    proc.stdin.end();
    await closed;
  }
}

async function transcript(threadId) {
  const { data } = await rpc("thread/items/list", { threadId, limit: 50 });
  return data.map(({ item }) => item.text ?? item.type);
}

async function resume(id) {
  const start = inputs.length;
  responses.push([message("Follow-up")]);
  await run("exec", "resume", "--skip-git-repo-check", id, "Continue");
  assert.equal(inputs.length, start + 1, "Missing or unexpected model request");
  return inputs[start];
}

function session(id = "") {
  const files = fs.globSync("sessions/**/*" + id + ".jsonl", { cwd: root });
  assert.equal(files.length, 1, "Expected one disposable rollout for " + id);
  const file = fs.realpathSync(path.join(root, files[0]));
  assert.ok(file.startsWith(root + "/sessions/"));
  return file;
}

async function startBrowser(env) {
  const server = spawn(process.execPath, [fileURLToPath(new URL("../server.mjs", import.meta.url))], {
    cwd: home, env: { ...env, CONTEXT_STUDIO_PORT: "0", CONTEXT_STUDIO_ALLOW_DIRECT_WRITE: "1" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  async function close() {
    if (server.exitCode !== null || server.signalCode) return;
    const closed = once(server, "close");
    server.kill();
    await closed;
  }
  try {
    const [line] = await once(createInterface({ input: server.stdout }), "line", { signal: AbortSignal.timeout(5000) });
    const url = line.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    async function request(route, payload) {
      const response = await fetch(url + "/api/" + route, {
        method: payload ? "POST" : "GET", headers: { "Content-Type": "application/json", Origin: url },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(5000),
      });
      const result = await response.json();
      assert.ok(response.ok, route + " " + result.error?.message);
      return result;
    }
    return {
      open: payload => request("open", payload),
      save: payload => request("save", payload),
      backups: ({ path }) => request("backups?path=" + encodeURIComponent(path)),
      restore: payload => request("restore", payload),
      close,
    };
  } catch (err) {
    await close();
    throw err;
  }
}

let studio;
async function edit(file, before, after, remove = []) {
  fs.utimesSync(file, 1, 1); // Satisfy the quiet period after the CLI exits.
  const { entries, hash } = await studio.open({ path: file });
  const target = entries.find(e => e.role === "assistant" && e.text === before);
  assert.ok(target?.editable, "Expected editable reply " + before);
  const deletions = remove.map(kind => entries.find(e => e.kind === kind && e.deletable)?.id);
  assert.ok(deletions.every(Boolean), "Missing deletable fixture entries");
  const update = { path: file, expectedHash: hash, patches: [{ id: target.id, text: after }], deletions };
  const saved = await studio.save(update);
  assert.equal(saved.synced, true, "Expected paginated transcript sync");
  await assert.rejects(studio.save(update), /changed after it was opened/i);
  return saved.summary;
}

try {
  fs.mkdirSync(root);
  fs.mkdirSync(env.TMPDIR);
  mock.listen(0, "127.0.0.1");
  await once(mock, "listening");
  fs.writeFileSync(path.join(root, "config.toml"), [
    'model_provider = "fixture"', 'model = "gpt-5.4"', '[model_providers.fixture]', 'name = "fixture"',
    'base_url = "http://127.0.0.1:' + mock.address().port + '/v1"', 'wire_api = "responses"',
  ].join("\n"));
  console.log((await run("--version")).stdout.trim());
  responses.push([
    { type: "reasoning", id: "rs_check", summary: [{ type: "summary_text", text: "Sample reasoning" }] },
    { type: "function_call", id: "fc_check", name: "exec_command", call_id: "call_check", arguments: '{"cmd":"pwd"}' },
  ], [message("Original")]);
  await run("exec", "--skip-git-repo-check", "--sandbox", "read-only", "Sample request");
  const parent = session();
  const original = fs.readFileSync(parent, "utf8");
  const id = JSON.parse(original.split("\n")[0]).payload.id;
  assert.deepEqual(await transcript(id), ["userMessage", "reasoning", "commandExecution", "Original"]);

  const isolated = { ...env, CONTEXT_STUDIO_BACKUP_DIR: path.join(home, "backups") };
  if (electron) {
    const { startElectron } = await import("../packages/electron/scripts/codex-adapter.mjs");
    studio = await startElectron(isolated, parent);
  } else {
    studio = await startBrowser(isolated);
  }
  await edit(parent, "Original", "Edited 🌿", ["reasoning", "tool-output"]);
  assert.deepEqual(await transcript(id), ["userMessage", "Edited 🌿"]);
  const input = await resume(id);
  assert.deepEqual(input.filter(i => i.role === "assistant").map(i => i.content[0].text), ["Edited 🌿"]);
  assert.ok(!input.some(i => ["reasoning", "function_call", "function_call_output"].includes(i.type)));
  console.log("PASS Save, restart and next model input");

  const { thread } = await rpc("thread/fork", { threadId: id, cwd: home, modelProvider: "fixture",
    model: "gpt-5.4", sandbox: "read-only", approvalPolicy: "never" });
  const frozen = fs.readFileSync(parent, "utf8");
  assert.ok((await studio.open({ path: parent })).entries.some(e => e.sharedLocked && e.text === "Edited 🌿" && !e.editable && !e.deletable));
  await resume(thread.id);
  const child = session(thread.id);
  const before = fs.readFileSync(child, "utf8");
  const saved = await edit(child, "Follow-up", "Fork edit");
  const items = await transcript(thread.id);
  assert.deepEqual(items.filter(i => i !== "userMessage"), ["Edited 🌿", "Follow-up", "Fork edit"]);
  const versions = await studio.backups({ path: child });
  const backupId = versions.backups.find(b => b.kind === "original").id;
  await studio.restore({ path: child, threadId: thread.id, expectedHash: saved.hash, backupId });
  assert.equal(fs.readFileSync(child, "utf8"), before);
  const restored = await transcript(thread.id);
  assert.deepEqual(restored, [...items.slice(0, -1), "Follow-up"]);
  assert.equal(fs.readFileSync(parent, "utf8"), frozen);
  console.log("PASS Shared locks, fork edit, restore and unchanged parent");

  // Equal byte length isolates model replay from SQLite checkpoint changes.
  const raw = fs.readFileSync(child, "utf8");
  const changed = raw.split("\n").map(line => line && JSON.parse(line).type === "response_item"
    ? line.replace("Follow-up", "JSON only") : line).join("\n");
  assert.notEqual(changed, raw);
  assert.equal(Buffer.byteLength(changed), Buffer.byteLength(raw));
  fs.writeFileSync(child, changed);
  assert.deepEqual(await transcript(thread.id), restored, "Transcript behavior changed. Recheck JSONL-only assumptions.");
  const next = await resume(thread.id);
  assert.equal(next.filter(i => i.role === "assistant").at(-1).content[0].text, "JSON only");
  console.log("PASS JSONL-only edit reaches the model while the transcript stays unchanged");
} finally {
  try {
    await studio?.close();
  } finally {
    mock.close();
    mock.closeAllConnections();
    fs.rmSync(home, { recursive: true, force: true });
  }
}
