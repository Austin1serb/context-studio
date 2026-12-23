// Only the fields the editor consumes cross its TypeScript boundary with the JS engine.
export type Status = { idle: boolean; activeTurnId: string | null };
export type SharedRange =
  | { start: number; cutoff: number; bytes: number; error?: never }
  | { error: string; bytes?: never }
  | null;
export interface Rollout {
  path: string;
  name: string;
  threadId: string | null;
  title: string;
  error?: string;
  size: number;
  mtimeMs: number;
  cwd: string | null;
  status: Status;
  isFork: boolean;
  inheritsHistory: boolean;
  sharedRange: SharedRange;
  isSubagent: boolean;
  parentThreadId: string | null;
  agentNickname: string | null;
  agentPath: string | null;
}
export interface Entry {
  id: string;
  text: string;
  tokens: number;
  role: string;
  kind: string;
  editable: boolean;
  deletable: boolean;
  inActiveContext: boolean;
  contextScope: string;
  toolName?: string;
  container?: string;
  archived?: boolean;
  desktopDisplaySync?: string;
  turnId?: string;
  contentPartCount?: number;
  lockedReason?: string;
  sharedLocked?: boolean;
  sharedDeleteLocked?: boolean;
  phase?: string;
  textOmitted?: boolean;
  textLength?: number;
  sourceLabel?: string;
}
export interface PrefixSegment {
  key: string;
  label: string;
  tokens: number;
  editId: string | null;
  deleteId: string | null;
}
type Usage = { input_tokens: number; cached_input_tokens: number; output_tokens: number };
export interface Summary {
  path: string;
  size: number;
  mtimeMs: number;
  hash: string;
  title?: string;
  stale?: boolean;
  isSubagent?: boolean;
  parentThreadId?: string | null;
  agentNickname?: string | null;
  agentPath?: string | null;
  status: Status;
  sharedRange: SharedRange;
  historyError?: string | null;
  meta: {
    threadId: string;
    isFork: boolean;
    inheritsHistory: boolean;
    historyBase?: { thread_id: string } | null;
    contextWindow?: number | null;
  };
  entries: Entry[];
  validation: { ok: boolean; issues: { code: string; severity: string; line?: number }[] };
  contextStats: {
    hasCompaction: boolean;
    activeVisibleTokens: number;
    prefixSegments: PrefixSegment[];
  };
  tokenStats: { editableTokens: number; allVisibleTokens: number };
  usage?: {
    last_token_usage?: Usage;
    reference_input_usage?: Usage;
    total_token_usage?: Usage;
    model_context_window?: number;
  } | null;
}
export interface Backup {
  id: string;
  kind: "original" | "manual";
  createdAt: string;
  size: number;
}
export type Patch = { id: string; text: string };
export type FileRequest = { path: string };
export type Snapshot = FileRequest & { expectedHash: string };
export type Save = Snapshot & { patches: Patch[]; deletions: string[] };
export type Restore = Snapshot & { threadId: string; backupId: string };
export interface Studio {
  config(): Promise<{ directWriteEnabled: boolean }>;
  enableOffline(confirmation: string): Promise<{ directWriteEnabled: boolean }>;
  rollouts(): Promise<{ rollouts: Rollout[] }>;
  open(request: FileRequest): Promise<Summary>;
  entry(request: FileRequest & { entryId: string }): Promise<{ id: string; text: string }>;
  backups(request: FileRequest): Promise<{ backups: Backup[] }>;
  createBackup(
    request: Snapshot & { label?: string },
  ): Promise<{ backup: Backup; backups: Backup[] }>;
  save(request: Save): Promise<{ summary: Summary; synced: boolean; backupPath: string }>;
  restore(request: Restore): Promise<{ summary: Summary; restored: Backup }>;
}
declare global {
  interface Window {
    studio: Studio;
  }
}

export type Request = {
  [K in keyof Studio]: { method: K; data: Parameters<Studio[K]>[0] };
}[keyof Studio];

export type Job = { id: number; request: Request };
export type Reply = { id: number; value: unknown } | { id: number; error: string };
