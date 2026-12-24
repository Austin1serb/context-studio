// Display hints come from tool names and structured metadata only.
const namedTools = new Map([
  ["read_file", "read"],
  ["list_dir", "list_files"],
  ["list_files", "list_files"],
  ["grep_files", "search"],
  ["search_files", "search"],
  ["apply_patch", "edit"],
  ["edit_file", "edit"],
  ["write_file", "edit"],
  ["web_search", "web_search"],
  ["open_page", "open_page"],
  ["find_in_page", "find_in_page"],
  ["view_image", "view_image"],
  ["image_gen", "generate_image"],
  ["image_gen__imagegen", "generate_image"],
  ["generate_image", "generate_image"],
  ["spawn_agent", "subagent"],
  ["wait_agent", "subagent"],
  ["send_message", "subagent"],
  ["close_agent", "subagent"],
  ["resume_agent", "subagent"],
  ["list_agents", "subagent"],
  ["followup_task", "subagent"],
  ["interrupt_agent", "subagent"],
]);

const shellTools = new Set(["exec_command", "shell_command", "shell", "local_shell_call"]);
const webTools = new Set(["web.run", "web__run", "mcp__codex_apps__search_service_web_run"]);

function webActivity(args) {
  // Direct web tools can store their request object as JSON.
  if (typeof args === "string") {
    if (args.length > 16_384) return;
    try {
      args = JSON.parse(args);
    } catch {
      return;
    }
  }
  if (!args || typeof args !== "object") return;
  const types = new Set();
  for (const [key, value] of Object.entries(args)) {
    if (!Array.isArray(value) || !value.length) continue;
    if (key === "find") types.add("find_in_page");
    else if (key === "open" || key === "click") types.add("open_page");
    else if (["search_query", "system2_search_query", "literature_search_query", "image_query"].includes(key)) types.add("web_search");
    else return;
  }
  if (types.size === 1) return types.values().next().value;
}

// A shell tool identifies a command. Only Codex can narrow that to a single
// action. Code Mode exec is a separate tool and keeps its original label.
export function classifyTool(call, parsed) {
  const name = call?.name ?? call?.type;
  if (webTools.has(name)) return webActivity(call.arguments);
  if (!shellTools.has(name)) return namedTools.get(name);

  const type = Array.isArray(parsed) ? parsed[0]?.type : undefined;
  if (["read", "list_files", "search"].includes(type) && parsed.every(action => action?.type === type)) {
    return type;
  }
  return "command";
}

function readable(value) {
  return typeof value === "string" && value.trim() ? value : "";
}

export function nativeActivity(item) {
  if (item?.type === "image_generation_call") {
    // Never copy the image result or encrypted content into the renderer.
    return { toolActivity: "generate_image", text: readable(item.revised_prompt) || readable(item.status) || "No prompt available." };
  }
  if (item?.type !== "web_search_call") return;
  const action = item.action;
  const url = readable(action?.url);
  if (action?.type === "open_page") return { toolActivity: "open_page", text: url || "No URL available." };
  if (action?.type === "find_in_page") {
    return { toolActivity: "find_in_page", text: [readable(action.pattern), url].filter(Boolean).join("\n") || "No search details available." };
  }
  if (action?.type && action.type !== "search") return { text: "No search details available." };
  const queries = Array.isArray(action?.queries) ? action.queries.map(readable).filter(Boolean) : [];
  return { toolActivity: "web_search", text: queries.join("\n") || readable(action?.query) || "No query available." };
}
