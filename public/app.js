import { analyzePrefixReuseState, matchesEntryFilter, matchesEntryScope } from "./prefix-reuse.js";

const connected = typeof window.__CONTEXT_STUDIO_MCP_CALL__ === "function";
let canSave = connected;

const state = {
  rollouts: [],
  current: null,
  edits: new Map(),
  deletions: new Set(),
  backups: [],
  expandedParents: new Set(),
  expanded: new Set(),
  page: 1,
  pageSize: 40,
  scope: "compact",
  filter: "all",
  query: "",
  syncing: false,
};

const $ = (selector) => document.querySelector(selector);
const els = {
  rolloutList: $("#rolloutList"), searchInput: $("#searchInput"), refreshButton: $("#refreshButton"),
  emptyEditor: $("#emptyEditor"), editorContent: $("#editorContent"), fileTitle: $("#fileTitle"),
  filePath: $("#filePath"), idleBadge: $("#idleBadge"), threadId: $("#threadId"),
  validationBadge: $("#validationBadge"), entryList: $("#entryList"), entrySearch: $("#entrySearch"),
  reloadButton: $("#reloadButton"), saveButton: $("#saveButton"), dirtyBadge: $("#dirtyBadge"),
  browserButton: $("#browserButton"), fullscreenButton: $("#fullscreenButton"), themeToggle: $("#themeToggle"), backupButton: $("#backupButton"), backupVersions: $("#backupVersions"), restoreButton: $("#restoreButton"),
  historyTokens: $("#historyTokens"), editedTokens: $("#editedTokens"), savedTokens: $("#savedTokens"),
  externalTokens: $("#externalTokens"), projectedTokens: $("#projectedTokens"), budgetNote: $("#budgetNote"),
  budgetRing: $("#budgetRing"), budgetPercent: $("#budgetPercent"), actualUsage: $("#actualUsage"),
  prefixReuseBadge: $("#prefixReuseBadge"), prefixReuseTokens: $("#prefixReuseTokens"),
  prefixReuseRatio: $("#prefixReuseRatio"), prefixReuseDetail: $("#prefixReuseDetail"),
  toast: $("#toast"), modal: $("#confirmModal"), idleConfirm: $("#idleConfirm"),
  confirmSave: $("#confirmSave"), cancelSave: $("#cancelSave"), saveSummary: $("#saveSummary"),
};

function fmtNumber(value) { return Number(value || 0).toLocaleString("en-US"); }
function fmtBytes(value) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 ** 2).toFixed(1)} MB`;
}
function fmtTime(ms) { return new Intl.DateTimeFormat("en-US", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ms)); }
function approxTokens(text) { return Math.ceil(new TextEncoder().encode(String(text || "")).length / 4); }
function editedEntryTokens(entry, text) {
  if (entry.kind === "reasoning") return entry.tokens;
  return approxTokens(text);
}
function currentEntryTokens(entry) {
  return state.edits.has(entry.id) ? editedEntryTokens(entry, currentText(entry)) : entry.tokens;
}

function analyzePrefixReuse() {
  return analyzePrefixReuseState({
    segments: state.current?.contextStats?.prefixSegments || [],
    entries: state.current?.entries || [],
    edits: state.edits,
    deletions: state.deletions,
    activeTokens: state.current?.contextStats?.activeVisibleTokens || 0,
  });
}

function renderPrefixReuse() {
  const result = analyzePrefixReuse();
  els.prefixReuseBadge.textContent = result.badge;
  els.prefixReuseBadge.className = `badge prefix-${result.kind}`;
  els.prefixReuseTokens.textContent = `≈ ${fmtNumber(result.preservedTokens)} tokens`;
  els.prefixReuseRatio.textContent = `Estimated prefix retained: ${result.ratio.toFixed(1)}%`;
  els.prefixReuseDetail.textContent = result.detail;
}

async function api(path, options = {}) {
  if (typeof window.__CONTEXT_STUDIO_MCP_CALL__ === "function") {
    return window.__CONTEXT_STUDIO_MCP_CALL__(path, options);
  }
  const response = await fetch(path, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) },
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error?.message || "Request failed");
    error.code = data.error?.code;
    error.details = data.error?.details;
    throw error;
  }
  return data;
}

function showToast(message, error = false, { centered = false, duration = error ? 8000 : 5000 } = {}) {
  els.toast.textContent = message;
  els.toast.classList.toggle("error", error);
  els.toast.classList.toggle("centered", centered);
  els.toast.classList.remove("hidden");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.add("hidden"), duration);
}

async function loadRollouts() {
  if (state.syncing) return;
  state.syncing = true;
  if (!state.rollouts.length) els.rolloutList.innerHTML = '<div class="empty">Loading Codex sessions…</div>';
  try {
    const data = await api("/api/rollouts");
    state.rollouts = data.rollouts;
    renderRollouts();
    await synchronizeCurrentFromIndex();
  } catch (error) {
    els.rolloutList.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
  } finally { state.syncing = false; }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]);
}

function historyLabels(item) {
  const labels = [];
  if (item.isFork) labels.push(["Forked", "Branched from another conversation."]);
  else if (item.inheritsHistory) labels.push(["Inherited", "Earlier history comes from another conversation."]);
  if (item.sharedRange?.error) labels.push(["Read-only", item.sharedRange.error]);
  else if (item.sharedRange) labels.push(["Shared", item.sharedRange.bytes > item.size
    ? "This session is read-only because the shared history extends beyond this file."
    : "Another session uses part of this history. Shared entries are locked."]);
  return labels;
}

function renderRollouts() {
  const q = els.searchInput.value.trim().toLowerCase();
  const byId = new Map(state.rollouts.map((item) => [item.threadId, item]));
  const childrenByParent = new Map();
  for (const item of state.rollouts) {
    if (!item.parentThreadId || !byId.has(item.parentThreadId)) continue;
    if (!childrenByParent.has(item.parentThreadId)) childrenByParent.set(item.parentThreadId, []);
    childrenByParent.get(item.parentThreadId).push(item);
  }
  const roots = state.rollouts.filter((item) => !item.parentThreadId || !byId.has(item.parentThreadId));
  const matches = (item) => `${item.title} ${item.cwd} ${item.threadId} ${item.agentNickname || ""} ${item.agentPath || ""} ${historyLabels(item).map(([label]) => label).join(" ")}`.toLowerCase().includes(q);
  const groups = roots.map((root) => ({ root, children: (childrenByParent.get(root.threadId) || []).sort((a, b) => b.mtimeMs - a.mtimeMs) }))
    .filter(({ root, children }) => !q || matches(root) || children.some(matches));
  if (!groups.length) {
    els.rolloutList.innerHTML = '<div class="empty">No matching threads</div>';
    return;
  }
  const itemButton = (item, child = false) => {
    const pills = historyLabels(item).map(([label, hint]) =>
      `<span class="history-pill ${label.toLowerCase()}" title="${escapeHtml(hint)}">${label}</span>`).join("");
    const card = `<button class="rollout-item ${child ? "subagent-item" : ""} ${state.current?.path === item.path ? "active" : ""}" data-path="${escapeHtml(item.path)}">
    <div class="title" title="${escapeHtml(item.title || "Untitled thread")}">${escapeHtml(item.title || "Untitled thread")}</div>
    <div class="sub"><span><i class="status-dot ${item.status?.idle ? "" : "active"}"></i>${item.status?.idle ? "Idle" : "Running"}${child ? " · Local history" : ""}</span><span>${fmtTime(item.mtimeMs)}</span></div>
    <div class="sub"><span>${fmtBytes(item.size)}</span><span>${pills}</span><span>${escapeHtml((item.threadId || "").slice(0, 8))}</span></div>
  </button>`;
    return child ? `<div class="subagent-row">${card}</div>` : card;
  };
  els.rolloutList.innerHTML = groups.map(({ root, children }) => {
    const childMatch = q && children.some(matches);
    const expanded = children.length && (state.expandedParents.has(root.threadId) || childMatch);
    return `<div class="thread-group">
      <div class="thread-row">${itemButton(root)}${children.length ? `<button class="subagent-toggle" data-parent="${escapeHtml(root.threadId)}" aria-label="${expanded ? "Collapse" : "Expand"} ${children.length} ${children.length === 1 ? "subagent" : "subagents"}"><span>${expanded ? "▾" : "▸"}</span>${children.length} ${children.length === 1 ? "subagent" : "subagents"}</button>` : ""}</div>
      ${children.length ? `<div class="subagent-list ${expanded ? "" : "hidden"}">${children.filter((child) => !q || matches(child) || matches(root)).map((child) => itemButton(child, true)).join("")}</div>` : ""}
    </div>`;
  }).join("");
  els.rolloutList.querySelectorAll(".rollout-item").forEach((button) => button.addEventListener("click", () => openRollout(button.dataset.path)));
  els.rolloutList.querySelectorAll(".subagent-toggle").forEach((button) => button.addEventListener("click", () => {
    const parent = button.dataset.parent;
    if (state.expandedParents.has(parent)) state.expandedParents.delete(parent); else state.expandedParents.add(parent);
    renderRollouts();
  }));
}

async function openRollout(filePath, force = false) {
  const previous = state.current;
  if (!force && (state.edits.size || state.deletions.size) && !confirm("Discard your unsaved changes?")) return;
  try {
    const data = await api("/api/open", { method: "POST", body: JSON.stringify({ path: filePath }) });
    if (force && (previous !== state.current || state.edits.size || state.deletions.size)) return;
    const indexed = state.rollouts.find((item) => item.path === filePath);
    els.entrySearch.value = state.query = "";
    data.title = indexed?.title || "Untitled thread";
    data.isSubagent = Boolean(indexed?.isSubagent);
    data.agentNickname = indexed?.agentNickname || null;
    data.agentPath = indexed?.agentPath || null;
    data.parentThreadId = indexed?.parentThreadId || null;
    state.current = data;
    state.backups = [];
    renderBackups();
    state.edits.clear();
    state.deletions.clear();
    state.expanded.clear();
    state.page = 1;
    state.scope = data.contextStats?.hasCompaction ? "compact" : "post-compact";
    state.filter = "all";
    renderRollouts();
    renderCurrent();
    if (!force) els.entryList.scrollTop = 0;
    await loadBackups();
  } catch (error) { showToast(error.message, true); }
}

function renderCurrent() {
  const doc = state.current;
  const hints = [];
  if (doc.meta.inheritsHistory && !doc.meta.isFork) hints.push("Only local entries are shown. Earlier history lives in another conversation.");
  if (doc.historyError) hints.push("Read-only. " + doc.historyError);
  else if (doc.sharedRange) hints.push("Another session uses part of this history. Locked entries are read-only.");
  const note = $("#historyNote");
  note.textContent = hints.join(" ");
  note.hidden = !hints.length;
  els.emptyEditor.classList.add("hidden");
  els.editorContent.classList.remove("hidden");
  renderStatusOnly();
  renderScopeControls();
  renderEntries();
  renderUsage();
}

function renderScopeControls() {
  if (!state.current) return;
  const counts = { compact: 0, "post-compact": 0, "pre-compact": 0 };
  for (const entry of state.current.entries) {
    for (const scope of Object.keys(counts)) {
      if (matchesEntryScope(entry, scope)) { counts[scope] += 1; break; }
    }
  }
  const hasCompaction = Boolean(state.current.contextStats?.hasCompaction);
  document.querySelectorAll(".scope-segment").forEach((button) => {
    const scope = button.dataset.scope;
    const label = scope === "compact" ? "Compacted" : scope === "pre-compact" ? "Before compaction" : hasCompaction ? "Since compaction" : "Current history";
    button.textContent = `${label} · ${fmtNumber(counts[scope])}`;
    button.classList.toggle("active", state.scope === scope);
    button.disabled = counts[scope] === 0;
  });
  document.querySelectorAll(".type-segment").forEach((button) => button.classList.toggle("active", state.filter === button.dataset.filter));
}

function validationLabel(validation) {
  if (validation.ok) return "Validated";
  const labels = {
    "invalid-json": "Unreadable JSON",
    "missing-session-meta": "Missing session header",
    "invalid-history-base": "Invalid inherited history",
    "invalid-ordinal": "Unexpected record number",
    "orphan-tool-output": "Missing tool call",
    "duplicate-tool-pair": "Duplicate tool call or result",
    "orphan-compacted-tool-output": "Missing compacted tool call",
    "duplicate-compacted-tool-pair": "Duplicate compacted tool call or result",
  };
  const issues = validation.issues.filter((issue) => issue.severity === "error");
  return [...new Set(issues.map(({ code, line }) =>
    (labels[code] || "Invalid structure") + (line ? ` (line ${line})` : "")
  ))].slice(0, 2).join(" · ") || "Invalid structure";
}

function renderStatusOnly() {
  const doc = state.current;
  if (!doc) return;
  els.fileTitle.textContent = doc.title || "Untitled thread";
  els.fileTitle.title = els.fileTitle.textContent;
  els.filePath.textContent = doc.path;
  els.filePath.title = doc.path;
  els.idleBadge.textContent = doc.status.idle
    ? doc.isSubagent ? "Idle · Subagent history" : "Idle"
    : `Running · ${doc.status.activeTurnId || "active"}${doc.isSubagent ? " · Subagent" : ""}`;
  els.idleBadge.className = `badge ${doc.status.idle ? "ok" : "bad"}`;
  els.threadId.title = doc.meta.threadId || "unknown";
  els.threadId.textContent = `Thread ${els.threadId.title}`;
  els.validationBadge.className = `badge ${doc.stale || !doc.validation.ok ? "bad" : "ok"}`;
  els.validationBadge.textContent = doc.stale ? "History changed. Reload to continue." : validationLabel(doc.validation);
  els.validationBadge.title = doc.meta.historyBase ? "Validation covers the local records only. Earlier history is inherited." : "";
  els.reloadButton.disabled = false;
  els.backupButton.disabled = !doc.status.idle || doc.stale;
  updateDirtyState();
  if (doc.stale) els.budgetNote.textContent = "The file or its shared history changed. Reload to refresh the estimate.";
}

function currentText(entry) { return state.edits.has(entry.id) ? state.edits.get(entry.id) : entry.text; }

function renderEntries() {
  if (!state.current) return;
  const query = state.query.toLowerCase();
  const matchedEntries = state.current.entries.filter((entry) => {
    const filterMatch = matchesEntryScope(entry, state.scope) && matchesEntryFilter(entry, state.filter);
    const searchMatch = !query || `${entry.role} ${entry.toolName || ""} ${currentText(entry)}`.toLowerCase().includes(query);
    return filterMatch && searchMatch;
  });
  if (!matchedEntries.length) {
    els.entryList.innerHTML = '<div class="empty">No matching entries</div>';
    return;
  }
  const totalPages = Math.max(1, Math.ceil(matchedEntries.length / state.pageSize));
  state.page = Math.min(Math.max(1, state.page), totalPages);
  const pageStart = (state.page - 1) * state.pageSize;
  const entries = matchedEntries.slice(pageStart, pageStart + state.pageSize);
  const divider = state.current.meta.isFork && state.page === 1
    ? '<div class="fork-divider" role="separator" aria-label="After fork">After fork</div>' : "";
  els.entryList.innerHTML = divider + entries.map((entry) => {
    const text = currentText(entry);
    const changed = state.edits.has(entry.id);
    const deleted = state.deletions.has(entry.id);
    const largeCollapsed = entry.editable && !deleted && text.length > 20000 && !state.expanded.has(entry.id);
    const title = ["tool-output", "mcp-call"].includes(entry.kind) ? entry.toolName : entry.role;
    const desktopSync = entry.desktopDisplaySync === "matched"
      ? "Desktop match"
      : entry.desktopDisplaySync === "ambiguous"
        ? "Multiple Desktop matches"
        : entry.desktopDisplaySync === "not-found"
          ? "No Desktop match"
          : null;
    const source = state.current.contextStats?.hasCompaction ? entry.sourceLabel : null;
    const meta = [source, desktopSync, entry.phase, entry.turnId ? `turn ${entry.turnId.slice(0, 8)}` : null, entry.contentPartCount > 1 ? `${entry.contentPartCount} parts` : null].filter(Boolean).join(" · ");
    const lock = entry.sharedLocked ? (state.current.historyError ? "Read-only" : "Shared · Locked")
      : entry.sharedDeleteLocked ? "Shared link · Cannot delete" : "";
    const badge = lock ? `<span class="history-pill shared" title="${escapeHtml(entry.lockedReason)}">🔒 ${lock}</span>` : "";
    return `<article class="entry-card ${entry.sharedLocked ? "shared-locked" : ""} ${changed ? "changed" : ""} ${deleted ? "deleted" : ""} ${entry.archived ? "archived" : ""} ${entry.editable || entry.deletable ? "" : "locked"}" data-id="${escapeHtml(entry.id)}">
      <div class="entry-head">
        <div class="entry-identity"><span class="role ${escapeHtml(entry.role)}">${escapeHtml(title)}</span>${badge}<span class="entry-meta">${escapeHtml(meta)}</span></div>
        <div class="entry-actions"><span class="token-pill">${deleted ? "Pending deletion · " : ""}≈ ${fmtNumber(currentEntryTokens(entry))} tokens</span><button class="mini-button restore ${changed ? "" : "hidden"}">Reset text</button>${entry.deletable ? `<button class="mini-button delete">${deleted ? "Undo deletion" : "Delete entry"}</button>` : ""}</div>
      </div>
      ${entry.textOmitted
        ? `<div class="locked-text">${escapeHtml(text)}\n\n… Omitted ${fmtNumber(Math.max(0, entry.textLength - text.length))} characters …</div><div class="lock-note">Large entry · <button class="mini-button load-full">Load full text</button></div>`
        : entry.editable && !deleted && !largeCollapsed
        ? `<textarea spellcheck="false" aria-label="Edit ${escapeHtml(title)}">${escapeHtml(text)}</textarea>`
        : largeCollapsed
          ? `<div class="locked-text">${escapeHtml(text.slice(0, 4000))}\n\n… Collapsed ${fmtNumber(text.length - 4000)} characters …</div><div class="lock-note">Large output · <button class="mini-button expand">Load and edit</button></div>`
        : `<div class="locked-text">${escapeHtml(text)}</div><div class="lock-note">🔒 ${escapeHtml(deleted ? "Undo deletion to keep this entry." : entry.lockedReason || "This record is read-only.")}</div>`}
    </article>`;
  }).join("") + renderPagination(matchedEntries.length, totalPages);

  els.entryList.querySelectorAll(".entry-card").forEach((card) => {
    const entry = state.current.entries.find((item) => item.id === card.dataset.id);
    const textarea = card.querySelector("textarea");
    if (textarea) textarea.addEventListener("input", () => {
      if (textarea.value === entry.text) state.edits.delete(entry.id);
      else state.edits.set(entry.id, textarea.value);
      card.classList.toggle("changed", state.edits.has(entry.id));
      card.querySelector(".restore")?.classList.toggle("hidden", !state.edits.has(entry.id));
      card.querySelector(".token-pill").textContent = `≈ ${fmtNumber(editedEntryTokens(entry, textarea.value))} tokens`;
      updateDirtyState();
      renderBudget();
    });
    card.querySelector(".restore")?.addEventListener("click", () => {
      state.edits.delete(entry.id);
      renderEntries();
      updateDirtyState();
      renderBudget();
    });
    card.querySelector(".delete")?.addEventListener("click", () => {
      if (state.deletions.has(entry.id)) state.deletions.delete(entry.id);
      else { state.deletions.add(entry.id); state.edits.delete(entry.id); }
      renderEntries(); updateDirtyState(); renderBudget();
    });
    card.querySelector(".expand")?.addEventListener("click", () => {
      state.expanded.add(entry.id);
      renderEntries();
      const expandedCard = els.entryList.querySelector(`[data-id="${CSS.escape(entry.id)}"]`);
      expandedCard?.scrollIntoView({ block: "center" });
    });
    card.querySelector(".load-full")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      button.textContent = "Loading…";
      try {
        const result = await api("/api/entry", {
          method: "POST",
          body: JSON.stringify({ path: state.current.path, entryId: entry.id }),
        });
        entry.text = result.text;
        entry.textOmitted = false;
        state.expanded.add(entry.id);
        renderEntries();
        els.entryList.querySelector(`[data-id="${CSS.escape(entry.id)}"]`)?.scrollIntoView({ block: "center" });
      } catch (error) {
        showToast(error.message, true);
        button.disabled = false;
        button.textContent = "Try again";
      }
    });
  });
  bindPagination(totalPages);
}

function renderPagination(totalItems, totalPages) {
  return `<nav class="pagination" aria-label="Context pages">
    <div class="pagination-summary">Page <strong>${state.page}</strong> / ${totalPages} · ${fmtNumber(totalItems)} ${totalItems === 1 ? "entry" : "entries"}</div>
    <div class="pagination-actions">
      <button class="page-button" data-page-action="first" ${state.page === 1 ? "disabled" : ""}>« First</button>
      <button class="page-button" data-page-action="prev" ${state.page === 1 ? "disabled" : ""}>‹ Previous</button>
      <label class="page-jump">Go to <input id="pageInput" class="page-input" type="number" min="1" max="${totalPages}" value="${state.page}" aria-label="Page number" /></label>
      <button class="page-button" data-page-action="next" ${state.page === totalPages ? "disabled" : ""}>Next ›</button>
      <button class="page-button" data-page-action="last" ${state.page === totalPages ? "disabled" : ""}>Last »</button>
    </div>
  </nav>`;
}

function bindPagination(totalPages) {
  const go = (page) => {
    state.page = Math.min(Math.max(1, page), totalPages);
    renderEntries();
    els.entryList.scrollTop = 0;
  };
  els.entryList.querySelector('[data-page-action="first"]')?.addEventListener("click", () => go(1));
  els.entryList.querySelector('[data-page-action="prev"]')?.addEventListener("click", () => go(state.page - 1));
  els.entryList.querySelector('[data-page-action="next"]')?.addEventListener("click", () => go(state.page + 1));
  els.entryList.querySelector('[data-page-action="last"]')?.addEventListener("click", () => go(totalPages));
  const pageInput = els.entryList.querySelector("#pageInput");
  pageInput?.addEventListener("change", (event) => go(Number(event.target.value)));
  pageInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); go(Number(event.currentTarget.value)); }
  });
}

function renderUsage() {
  const usage = state.current?.usage;
  const last = usage?.last_token_usage;
  if (!last) els.actualUsage.textContent = "No token usage recorded for this thread.";
  else {
    const reference = usage.reference_input_usage || last;
    const input = Math.max(0, Number(reference.input_tokens) || 0);
    const cached = Math.min(input, Math.max(0, Number(reference.cached_input_tokens) || 0));
    const uncached = Math.max(0, input - cached);
    const hitRate = input ? `${((cached / input) * 100).toFixed(1)}%` : "Unavailable";
    const totalUsage = usage.total_token_usage;
    const totalInput = Math.max(0, Number(totalUsage?.input_tokens) || 0);
    const totalCached = Math.min(totalInput, Math.max(0, Number(totalUsage?.cached_input_tokens) || 0));
    const totalHitRate = totalInput ? `${((totalCached / totalInput) * 100).toFixed(1)}%` : "Unavailable";
    els.actualUsage.innerHTML = `Last input <strong>${fmtNumber(input)}</strong><br>Cached input <strong>${fmtNumber(cached)}</strong><br>Uncached input <strong>${fmtNumber(uncached)}</strong><br>Cache hit rate <strong>${hitRate}</strong><br>Session hit rate <strong>${totalHitRate}</strong><br>Last output <strong>${fmtNumber(reference.output_tokens)}</strong><br>Context window <strong>${fmtNumber(usage.model_context_window || state.current.meta.contextWindow)}</strong>`;
  }
  renderBudget();
}

function renderBudget() {
  if (!state.current) return;
  const archival = state.current.tokenStats.allVisibleTokens;
  let archivalEdited = 0;
  for (const entry of state.current.entries) {
    if (state.deletions.has(entry.id)) continue;
    archivalEdited += currentEntryTokens(entry);
  }
  const activeOriginal = state.current.contextStats?.activeVisibleTokens ?? archival;
  const activeEntryOriginal = state.current.entries
    .filter((entry) => entry.inActiveContext)
    .reduce((sum, entry) => sum + entry.tokens, 0);
  let activeEdited = Math.max(0, activeOriginal - activeEntryOriginal);
  for (const entry of state.current.entries) {
    if (!entry.inActiveContext) continue;
    if (state.deletions.has(entry.id)) continue;
    activeEdited += currentEntryTokens(entry);
  }
  const saved = Math.max(0, activeOriginal - activeEdited);
  const reference = state.current.usage?.reference_input_usage || state.current.usage?.last_token_usage;
  const measuredInput = Number(reference?.input_tokens) || 0;
  const external = measuredInput ? Math.max(0, measuredInput - activeOriginal) : null;
  const total = measuredInput ? Math.max(0, measuredInput + activeEdited - activeOriginal) : activeEdited;
  const windowSize = state.current.usage?.model_context_window || state.current.meta.contextWindow || 0;
  const percent = windowSize ? Math.min(100, (total / windowSize) * 100) : 0;
  const archivalChanged = archivalEdited !== archival;
  els.historyTokens.textContent = archivalChanged ? `${fmtNumber(archival)} → ${fmtNumber(archivalEdited)}` : fmtNumber(archival);
  els.editedTokens.textContent = fmtNumber(activeEdited);
  els.savedTokens.textContent = `${fmtNumber(saved)}${saved && activeOriginal ? ` (${((saved / activeOriginal) * 100).toFixed(1)}%)` : ""}`;
  els.externalTokens.textContent = external === null ? "Unknown" : `≈ ${fmtNumber(external)}`;
  els.projectedTokens.textContent = fmtNumber(total);
  els.budgetPercent.textContent = windowSize ? `${percent.toFixed(1)}%` : "—";
  els.budgetRing.style.setProperty("--percent", percent);
  const inactiveChanges = [...new Set([...state.edits.keys(), ...state.deletions])]
    .filter((id) => !state.current.entries.find((entry) => entry.id === id)?.inActiveContext).length;
  if (state.current.stale) {
    els.budgetNote.textContent = "The file or its shared history changed. Reload to refresh the estimate.";
  } else if (!measuredInput) {
    els.budgetNote.textContent = "No measured input yet. Estimates will update when Codex records token usage.";
  } else {
    els.budgetNote.textContent = `Last input: ${fmtNumber(measuredInput)} tokens. Other input includes instructions, tools, plugins, skills and estimation error.${inactiveChanges ? ` Edits to archived history (${inactiveChanges}) do not affect the projected input.` : ""}`;
  }
  renderPrefixReuse();
}

function updateRestoreState() {
  els.restoreButton.disabled = !canSave || !state.backups.length || Boolean(state.edits.size || state.deletions.size || !state.current?.status.idle || state.current?.stale || state.current?.historyError);
}

function updateDirtyState() {
  updateRestoreState();
  const dirty = state.edits.size > 0 || state.deletions.size > 0;
  els.dirtyBadge.classList.toggle("hidden", !dirty);
  els.saveButton.disabled = !canSave || !dirty || !state.current?.status.idle || !state.current?.validation.ok || state.current?.stale;
}

function openSaveModal() {
  if (!state.edits.size && !state.deletions.size) return;
  let before = 0; let after = 0;
  for (const entry of state.current.entries) {
    before += entry.tokens;
    if (!state.deletions.has(entry.id)) after += currentEntryTokens(entry);
  }
  const prefix = analyzePrefixReuse();
  els.saveSummary.innerHTML = `Text edits: <strong>${state.edits.size}</strong><br>Entries to delete: <strong>${state.deletions.size}</strong><br>Estimated history: <strong>${fmtNumber(before)}</strong> → <strong>${fmtNumber(after)}</strong> tokens<br>Prefix reuse: <strong>${escapeHtml(prefix.badge)}</strong>, retaining <strong>${prefix.ratio.toFixed(1)}%</strong> of the prefix<br>Thread: <strong>${escapeHtml(state.current.title)}</strong>`;
  els.idleConfirm.checked = false;
  els.confirmSave.disabled = true;
  els.modal.classList.remove("hidden");
}

async function save() {
  els.confirmSave.disabled = true;
  const patches = [...state.edits].map(([id, text]) => ({ id, text }));
  const deletions = [...state.deletions];
  try {
    const result = await api("/api/save", { method: "POST", body: JSON.stringify({ path: state.current.path, expectedHash: state.current.hash, patches, deletions }) });
    els.modal.classList.add("hidden");
    state.current = result.summary;
    state.current.title = state.rollouts.find((item) => item.path === state.current.path)?.title || "Untitled thread";
    state.edits.clear();
    state.deletions.clear();
    renderCurrent();
    await loadRollouts();
    await loadBackups();
    if (result.staged) {
      showToast("Changes staged. Check the controller thread for confirmation after Codex reloads the target.", false, { duration: 7000 });
      return;
    }
    showToast(`Saved. Original backup: ${result.backupPath}`);
  } catch (error) {
    els.modal.classList.add("hidden");
    showToast(`${error.code || "SAVE_FAILED"}: ${error.message}`, true);
  }
}

async function loadBackups() {
  if (!state.current) return;
  try {
    const current = state.current;
    const data = await api(`/api/backups?path=${encodeURIComponent(current.path)}`);
    if (state.current !== current) return;
    state.backups = data.backups;
    renderBackups();
  } catch (error) { showToast(error.message, true); }
}

function renderBackups() {
  if (!state.backups.length) {
    els.backupVersions.innerHTML = '<option value="">No backups yet</option>';
    els.backupVersions.disabled = true; els.restoreButton.disabled = true; return;
  }
  els.backupVersions.innerHTML = state.backups.map((backup) => `<option value="${escapeHtml(backup.id)}">${backup.kind === "original" ? "Original" : "Manual backup"} · ${new Date(backup.createdAt).toLocaleString("en-US")} · ${fmtBytes(backup.size)}</option>`).join("");
  els.backupVersions.disabled = false;
  updateRestoreState();
}

async function createBackup() {
  try {
    const data = await api("/api/backups", { method: "POST", body: JSON.stringify({ path: state.current.path, expectedHash: state.current.hash }) });
    state.backups = data.backups; renderBackups(); showToast("Backup created.");
  } catch (error) { showToast(`${error.code || "BACKUP_FAILED"}: ${error.message}`, true); }
}

async function restoreSelectedBackup() {
  const backupId = els.backupVersions.value;
  if (!backupId || !state.current) return;
  if (!confirm("Replace this thread with the selected backup? This will overwrite the current version without making another backup.")) return;
  try {
    const result = await api("/api/restore", { method: "POST", body: JSON.stringify({ path: state.current.path, expectedHash: state.current.hash, threadId: state.current.meta.threadId, backupId }) });
    result.summary.title = state.current.title; state.current = result.summary; state.edits.clear(); state.deletions.clear();
    renderCurrent(); await loadRollouts(); await loadBackups();
    if (result.staged) {
      showToast("Restore staged. Check the controller thread for confirmation after Codex reloads the target.", false, { centered: true, duration: 7000 });
      return;
    }
    showToast("Backup restored.", false, { centered: true, duration: 1600 });
  } catch (error) { showToast(`${error.code || "RESTORE_FAILED"}: ${error.message}`, true); }
}

async function synchronizeCurrentFromIndex() {
  if (!state.current) return;
  const indexed = state.rollouts.find((item) => item.path === state.current.path);
  if (!indexed) return;
  state.current.title = indexed.title || state.current.title;
  state.current.isSubagent = Boolean(indexed.isSubagent);
  state.current.agentNickname = indexed.agentNickname || null;
  state.current.agentPath = indexed.agentPath || null;
  state.current.parentThreadId = indexed.parentThreadId || null;
  state.current.status = indexed.status;
  const changed = indexed.mtimeMs !== state.current.mtimeMs || indexed.size !== state.current.size ||
    JSON.stringify(indexed.sharedRange) !== JSON.stringify(state.current.sharedRange);
  if (changed) {
    if (indexed.status.idle && !state.edits.size && !state.deletions.size) await openRollout(state.current.path, true);
    else { state.current.stale = true; renderStatusOnly(); }
  } else { renderStatusOnly(); }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("context-studio-theme", theme);
  els.themeToggle.textContent = theme === "light" ? "☾ Dark" : "☀ Light";
}

els.refreshButton.addEventListener("click", loadRollouts);
els.searchInput.addEventListener("input", renderRollouts);
els.entrySearch.addEventListener("input", () => { state.query = els.entrySearch.value; state.page = 1; renderEntries(); });
els.reloadButton.addEventListener("click", () => state.current && openRollout(state.current.path));
els.backupButton.addEventListener("click", createBackup);
els.restoreButton.addEventListener("click", restoreSelectedBackup);
els.backupVersions.addEventListener("change", renderBackups);
els.themeToggle.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light"));
els.fullscreenButton?.addEventListener("click", async () => {
  try {
    if (typeof window.__CONTEXT_STUDIO_REQUEST_FULLSCREEN__ !== "function") throw new Error("Full screen requires the embedded Codex app.");
    await window.__CONTEXT_STUDIO_REQUEST_FULLSCREEN__();
  } catch (error) { showToast(`Could not enter full screen: ${error.message}`, true); }
});
if (!connected || window.__CONTEXT_STUDIO_EXTERNAL__) {
  els.browserButton?.classList.add("hidden");
  els.fullscreenButton?.classList.add("hidden");
} else {
  els.browserButton?.addEventListener("click", async () => {
    try {
      if (typeof window.__CONTEXT_STUDIO_OPEN_BROWSER__ !== "function") throw new Error("Open in browser requires the embedded Codex app.");
      await window.__CONTEXT_STUDIO_OPEN_BROWSER__();
    } catch (error) { showToast(`Could not open browser: ${error.message}`, true); }
  });
}
els.saveButton.addEventListener("click", openSaveModal);
els.cancelSave.addEventListener("click", () => els.modal.classList.add("hidden"));
els.idleConfirm.addEventListener("change", () => { els.confirmSave.disabled = !els.idleConfirm.checked; });
els.confirmSave.addEventListener("click", save);
document.querySelectorAll(".scope-segment").forEach((button) => button.addEventListener("click", () => {
  state.scope = button.dataset.scope; state.page = 1; renderScopeControls(); renderEntries();
}));
document.querySelectorAll(".type-segment").forEach((button) => button.addEventListener("click", () => {
  state.filter = button.dataset.filter; state.page = 1; renderScopeControls(); renderEntries();
}));
window.addEventListener("beforeunload", (event) => { if (state.edits.size || state.deletions.size) { event.preventDefault(); event.returnValue = ""; } });

applyTheme(localStorage.getItem("context-studio-theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
async function startStudio() {
  if (!connected) {
    try {
      canSave = (await api("/api/config")).directWriteEnabled === true;
    } catch (error) {
      showToast(error.message, true);
    }
    $("#modeLabel").textContent = canSave ? "Offline editing · Keep Codex closed" : "Preview only · Save and restore disabled";
    if (!canSave) {
      els.saveButton.title = els.restoreButton.title = "Use the Codex plugin or restart in offline edit mode.";
      $(".empty-editor p").textContent = "Preview changes and create backups here. Use the plugin or offline editing to save.";
    }
  }
  await loadRollouts();
  setInterval(loadRollouts, 1500);
}
startStudio();
