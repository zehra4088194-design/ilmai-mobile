/** Shapes copied from the ilmai.online route handlers (src/lib/workspace/{types,agent,terminal,files}.ts). Nothing here is invented. */
export type WorkspaceStatus = 'none' | 'creating' | 'running' | 'paused' | 'resuming' | 'restoring' | 'expired' | 'error' | 'deleted';

export type Workspace = {
  id: string; conversationId: string | null; status: WorkspaceStatus; template?: string; createdAt: string; lastActivityAt: string;
  pausedAt: string | null; expiresAt: string | null; lastCheckpointAt: string | null; error: string | null;
  usage: { computeSeconds: number; storageBytes: number; limitStorageBytes: number; creditsUsed: number };
};

export type FileEntry = { name: string; path: string; kind: 'file' | 'dir' | 'symlink'; size?: number };
export type FileContent = { path: string; content: string; size: number; truncated: boolean; binary: boolean; version: string };
export type SearchHit = { path: string; line: number; text: string };

/** NDJSON lines from `POST /api/workspaces/:id/terminal/exec`. */
export type ExecEvent =
  | { type: 'start'; processId: string }
  | { type: 'stdout'; data: string }
  | { type: 'stderr'; data: string }
  | { type: 'exit'; code: number; durationMs: number }
  | { type: 'error'; message: string };

export type ToolResult = Record<string, unknown>;
/** NDJSON lines from `POST /api/workspaces/:id/agent`. */
export type AgentEvent =
  | { type: 'assistant'; text: string }
  | { type: 'tool_call'; id: string; name: string; args: unknown }
  | { type: 'tool_result'; id: string; name: string; result: ToolResult }
  | { type: 'done'; iterations: number; hitLimit: boolean }
  | { type: 'error'; message: string };

export type AgentBody = { prompt: string; model: string; requestId: string };
export type PreviewResult = { port: number; url: string; expiresAt: string | null };
