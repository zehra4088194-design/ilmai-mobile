import type { FeatureState, MessageRow } from '@/types/api';
import { WORKSPACE_KIND } from '@/utils/history';
import type { AgentEvent, ToolResult, WorkspaceStatus } from '@/types/workspace';

/** meta.kind the backend stamps on every workspace agent message (user prompt and final answer). */
export const isWorkspaceRow = (m: Pick<MessageRow, 'meta'>) => m.meta?.kind === WORKSPACE_KIND;

export const STATUS_LABEL: Record<WorkspaceStatus, string> = {
  none: 'Not started', creating: 'Creating Linux workspace…', running: 'Connected', paused: 'Paused (resumes on open)',
  resuming: 'Resuming…', restoring: 'Restoring files from checkpoint…', expired: 'Expired (restores from checkpoint)', error: 'Error', deleted: 'Deleted',
};
export const BUSY_STATUSES: ReadonlySet<WorkspaceStatus> = new Set(['creating', 'resuming', 'restoring']);
/** Statuses where opening the screen should call the idempotent POST so the backend resumes/restores. */
export const AUTO_ENSURE_STATUSES: ReadonlySet<WorkspaceStatus> = new Set(['paused', 'expired']);
/** Statuses that need an explicit user tap (a new sandbox is billed compute; an error needs a conscious retry). */
export const MANUAL_START_STATUSES: ReadonlySet<WorkspaceStatus> = new Set(['none', 'error', 'deleted']);
export const isReady = (s: WorkspaceStatus | undefined) => s === 'running';

// ---------------------------------------------------------------------------------------------------------------- agent transcript
export type ToolStep = { id: string; name: string; summary: string; result?: { ok: boolean; text: string } };
export type AgentTurn = {
  requestId: string; prompt: string; steps: ToolStep[]; texts: string[]; final?: string;
  status: 'running' | 'done' | 'limit' | 'error' | 'cancelled' | 'unconfirmed' | 'restored';
  error?: string; createdAt?: string;
};

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
export function summarizeArgs(name: string, args: unknown): string {
  const a = (args && typeof args === 'object' ? args : {}) as Record<string, unknown>;
  if (typeof a.command === 'string') return clip(a.command, 240);
  if (typeof a.path === 'string') return name === 'files_write' ? `${a.path} (${typeof a.content === 'string' ? a.content.length : 0} chars)` : a.path;
  if (name === 'files_move') return `${String(a.from)} → ${String(a.to)}`;
  if (typeof a.query === 'string') return clip(a.query, 120);
  if (typeof a.port === 'number') return `port ${a.port}`;
  if (typeof a.pid === 'number') return `pid ${a.pid}`;
  return clip(JSON.stringify(args ?? {}), 160);
}
/** Honest result line: ok only if the backend said ok === true (and exit_code 0 for commands). */
export function summarizeResult(result: ToolResult): { ok: boolean; text: string } {
  const exit = typeof result.exit_code === 'number' ? result.exit_code : undefined;
  const ok = result.ok === true && (exit === undefined || exit === 0);
  if (exit !== undefined) {
    const tail = [result.stdout, result.stderr].filter((x): x is string => typeof x === 'string' && x.trim().length > 0).join('\n').trim();
    return { ok, text: `exit ${exit}${tail ? `\n${clip(tail.slice(-1200), 1200)}` : ''}` };
  }
  if (typeof result.error === 'string') return { ok: false, text: result.error };
  if (typeof result.url === 'string') return { ok, text: result.url };
  if (Array.isArray(result.entries)) return { ok, text: `${result.entries.length} entries` };
  if (Array.isArray(result.hits)) return { ok, text: `${result.hits.length} matches` };
  if (typeof result.started === 'boolean') return { ok, text: `started in background (pid ${String(result.pid)}); not confirmed running` };
  return { ok, text: ok ? 'ok' : 'failed' };
}

export function newTurn(requestId: string, prompt: string): AgentTurn { return { requestId, prompt, steps: [], texts: [], status: 'running' }; }

/** Pure reducer: applies one backend AgentEvent to a live turn. */
export function applyAgentEvent(turn: AgentTurn, e: AgentEvent): AgentTurn {
  switch (e.type) {
    case 'assistant': return { ...turn, texts: [...turn.texts, e.text], final: e.text };
    case 'tool_call': return { ...turn, steps: [...turn.steps, { id: e.id, name: e.name, summary: summarizeArgs(e.name, e.args) }] };
    case 'tool_result': return { ...turn, steps: turn.steps.map((s) => (s.id === e.id ? { ...s, result: summarizeResult(e.result) } : s)) };
    case 'done': return turn.status === 'error' ? turn : { ...turn, status: e.hitLimit ? 'limit' : 'done' };
    case 'error': return { ...turn, status: 'error', error: e.message };
    default: return turn;
  }
}
/** If the stream closed without a done/error event the outcome is NOT confirmed — never present it as success. */
export function finishStream(turn: AgentTurn, aborted: boolean): AgentTurn {
  if (turn.status !== 'running') return turn;
  return { ...turn, status: aborted ? 'cancelled' : 'unconfirmed' };
}

/**
 * Rebuilds the transcript from persisted conversation rows (backend `messages.meta.kind === 'workspace_agent'`,
 * `meta.request` = requestId). Tool calls are not persisted by the backend, so restored turns show prompt + final answer only.
 * Live turns (kept in memory for the current run) replace their persisted counterpart so nothing is shown twice.
 */
export function mergeTranscript(rows: MessageRow[], live: AgentTurn[]): AgentTurn[] {
  const liveById = new Map(live.map((t) => [t.requestId, t]));
  const turns = new Map<string, AgentTurn>();
  const order: string[] = [];
  const idToRequest = new Map<string, string>();
  for (const m of rows) {
    if (!isWorkspaceRow(m)) continue;
    const metaReq = typeof m.meta?.request === 'string' ? m.meta.request : undefined;
    if (m.role === 'user') {
      const req = metaReq ?? m.id;
      idToRequest.set(m.id, req);
      const base: AgentTurn = liveById.get(req) ?? { requestId: req, prompt: m.content, steps: [], texts: [], status: 'restored', createdAt: m.created_at };
      if (!turns.has(req)) order.push(req);
      turns.set(req, { ...base, prompt: m.content });
    } else if (m.role === 'assistant') {
      const turnId = typeof m.meta?.turn === 'string' ? m.meta.turn : undefined;
      const req = metaReq ?? (turnId ? idToRequest.get(turnId) : undefined) ?? m.id;
      const existing = turns.get(req);
      if (existing) turns.set(req, { ...existing, final: m.content });
      else { order.push(req); turns.set(req, { requestId: req, prompt: '', steps: [], texts: [], final: m.content, status: 'restored', createdAt: m.created_at }); }
    }
  }
  // Live turns that are not persisted yet (the request is still starting).
  for (const t of live) if (!turns.has(t.requestId)) { order.push(t.requestId); turns.set(t.requestId, t); }
  return order.map((r) => turns.get(r)!);
}

// ---------------------------------------------------------------------------------------------------------------- terminal buffer
export type TermLine = { id: number; kind: 'out' | 'err' | 'in' | 'sys'; text: string };
export type TermBuffer = { lines: TermLine[]; nextId: number; partial: { kind: TermLine['kind']; text: string } | null };
export const MAX_TERM_LINES = 3000;
export const MAX_LINE_CHARS = 4000;
export const emptyBuffer = (): TermBuffer => ({ lines: [], nextId: 1, partial: null });

/** Appends streamed text, splitting on newlines. Bounded so very long output never freezes or exhausts memory. */
export function appendTerminal(buf: TermBuffer, kind: TermLine['kind'], data: string): TermBuffer {
  const lines = buf.lines.slice();
  let nextId = buf.nextId;
  let partial = buf.partial;
  const parts = data.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  parts.forEach((piece, i) => {
    const last = i === parts.length - 1;
    const cur = partial && partial.kind === kind ? partial.text + piece : piece;
    if (partial && partial.kind !== kind) { lines.push({ id: nextId++, kind: partial.kind, text: partial.text }); }
    partial = null;
    if (last) { partial = cur ? { kind, text: cur.length > MAX_LINE_CHARS ? cur.slice(-MAX_LINE_CHARS) : cur } : null; }
    else lines.push({ id: nextId++, kind, text: cur.length > MAX_LINE_CHARS ? `${cur.slice(0, MAX_LINE_CHARS)}…` : cur });
  });
  const trimmed = lines.length > MAX_TERM_LINES ? lines.slice(lines.length - MAX_TERM_LINES) : lines;
  return { lines: trimmed, nextId, partial };
}
export const flushPartial = (buf: TermBuffer): TermBuffer => (buf.partial ? { lines: [...buf.lines, { id: buf.nextId, kind: buf.partial.kind, text: buf.partial.text }], nextId: buf.nextId + 1, partial: null } : buf);
export const bufferText = (buf: TermBuffer) => [...buf.lines.map((l) => l.text), ...(buf.partial ? [buf.partial.text] : [])].join('\n');

// ---------------------------------------------------------------------------------------------------------------- paths
export const parentPath = (p: string) => { const i = p.lastIndexOf('/'); return i < 0 ? '.' : p.slice(0, i) || '.'; };
export const joinPath = (dir: string, name: string) => (dir === '.' || dir === '' ? name : `${dir.replace(/\/+$/, '')}/${name}`);
export const fmtBytes = (n?: number) => (n === undefined ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
export const validPortInput = (v: string): number | null => { const n = Number(v); return Number.isInteger(n) && n >= 1024 && n <= 65535 && n !== 49982 && n !== 49983 ? n : null; };
/** Client-side hint only; the backend's `cleanRelPath` remains the real validator. */
export const validEntryName = (n: string) => n.trim().length > 0 && !/[\\/\0]/.test(n) && n !== '.' && n !== '..';

// ---------------------------------------------------------------------------------------------------------------- feature flag
/**
 * How the Workspace entry behaves for the backend's `ai_workspace` feature state. `undefined` means the backend omitted
 * the flag (hidden / disabled), so no entry is shown. The app never enables or bypasses anything on its own.
 */
export type EntryMode = 'hidden' | 'open' | 'plan_locked' | 'coming_soon';
export function workspaceEntryMode(state: FeatureState | undefined): EntryMode {
  if (state === 'active') return 'open';
  if (state === 'locked_plan') return 'plan_locked';
  if (state === 'coming_soon') return 'coming_soon';
  return 'hidden';
}
