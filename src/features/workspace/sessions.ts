import { ApiError, toMessage } from '@/services/api/errors';
import type { workspaceApi as WorkspaceApi } from '@/services/api';
import type { MessageRow } from '@/types/api';
import type { FileContent, Workspace } from '@/types/workspace';
import { Store } from './store';
import {
  AUTO_ENSURE_STATUSES, BUSY_STATUSES, appendTerminal, applyAgentEvent, emptyBuffer, finishStream, flushPartial, isWorkspaceRow, mergeTranscript, newTurn,
  type AgentTurn, type TermBuffer, type TermLine,
} from './workspaceLogic';

type Api = typeof WorkspaceApi;
const isAbort = (e: unknown) => e instanceof ApiError && e.code === 'aborted';

// ===================================================================================================================== lifecycle
export type SessionState = { phase: 'loading' | 'ready' | 'error'; workspace: Workspace | null; error: string | null; ensuring: boolean; savingCheckpoint: boolean; notice: string | null };

/**
 * One conversation -> one backend workspace. `open()` does the read-only GET lookup first; the idempotent POST
 * (create/resume/restore) runs only for paused/expired workspaces or when the user explicitly starts one. A single
 * in-flight POST is shared, so rapid re-opens/taps can never fire two ensure calls from this client.
 */
export class WorkspaceSession extends Store<SessionState> {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ensureP: Promise<void> | null = null;
  private disposed = false;
  constructor(readonly conversationId: string, private api: Pick<Api, 'lookup' | 'ensure' | 'get' | 'checkpoint'>, private pollMs = 2500) {
    super({ phase: 'loading', workspace: null, error: null, ensuring: false, savingCheckpoint: false, notice: null });
  }

  async open(): Promise<void> {
    this.set({ phase: 'loading', error: null });
    try {
      const w = await this.api.lookup(this.conversationId);
      if (this.disposed) return;
      this.set({ phase: 'ready', workspace: w });
      if (w && AUTO_ENSURE_STATUSES.has(w.status)) await this.ensure();
      else this.schedulePoll();
    } catch (e) { if (!this.disposed) this.set({ phase: 'error', error: toMessage(e) }); }
  }

  ensure(): Promise<void> {
    if (this.ensureP) return this.ensureP;
    this.set({ ensuring: true, error: null, phase: 'ready' });
    this.ensureP = (async () => {
      try {
        const w = await this.api.ensure(this.conversationId);
        if (!this.disposed) this.set({ workspace: w });
      } catch (e) {
        // A timed-out/failed POST does not mean the sandbox failed: re-read the real status before reporting.
        if (!this.disposed) { this.set({ error: toMessage(e) }); await this.refresh(true); }
      } finally { this.ensureP = null; if (!this.disposed) { this.set({ ensuring: false }); this.schedulePoll(); } }
    })();
    return this.ensureP;
  }

  async refresh(quiet = false): Promise<void> {
    try {
      const id = this.state.workspace?.id;
      const w = id ? await this.api.get(id) : await this.api.lookup(this.conversationId);
      if (this.disposed) return;
      this.set({ workspace: w, ...(quiet ? {} : { error: null }) });
      this.schedulePoll();
    } catch (e) { if (!quiet && !this.disposed) this.set({ error: toMessage(e) }); }
  }

  async checkpoint(): Promise<boolean> {
    const w = this.state.workspace;
    if (!w || w.status !== 'running' || this.state.savingCheckpoint) return false;
    this.set({ savingCheckpoint: true, error: null, notice: null });
    try {
      const next = await this.api.checkpoint(w.id);
      this.set({ workspace: next, notice: 'Checkpoint saved' });
      return true;
    } catch (e) { this.set({ error: toMessage(e) }); return false; }
    finally { this.set({ savingCheckpoint: false }); }
  }

  clearNotice() { this.set({ notice: null }); }
  dispose() { this.disposed = true; if (this.timer) clearTimeout(this.timer); this.timer = null; }

  private schedulePoll() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    const w = this.state.workspace;
    if (this.disposed || !w || !BUSY_STATUSES.has(w.status)) return;
    this.timer = setTimeout(() => { this.timer = null; void this.refresh(true); }, this.pollMs);
  }
}

// ===================================================================================================================== AI agent
export type AgentState = { live: AgentTurn[]; rows: MessageRow[]; turns: AgentTurn[]; running: boolean; loadingHistory: boolean; error: string | null };

export class AgentSession extends Store<AgentState> {
  private abort: AbortController | null = null;
  constructor(
    private workspaceId: string, private conversationId: string,
    private deps: { api: Pick<Api, 'agent'>; loadRows: (conversationId: string) => Promise<MessageRow[]>; makeId: () => string },
  ) { super({ live: [], rows: [], turns: [], running: false, loadingHistory: false, error: null }); }

  private recompute(patch: Partial<AgentState> = {}) {
    this.set((s) => { const live = patch.live ?? s.live; const rows = patch.rows ?? s.rows; return { ...patch, turns: mergeTranscript(rows, live) }; });
  }

  /** Restores the transcript from the backend (persisted conversation messages), not from component state. */
  async loadHistory(): Promise<void> {
    this.set({ loadingHistory: true, error: null });
    try { const rows = (await this.deps.loadRows(this.conversationId)).filter(isWorkspaceRow); this.recompute({ rows, loadingHistory: false }); }
    catch (e) { this.set({ loadingHistory: false, error: toMessage(e) }); }
  }

  async run(prompt: string, model: string): Promise<void> {
    const text = prompt.trim();
    if (!text || this.state.running) return;
    const requestId = this.deps.makeId();
    const ac = new AbortController(); this.abort = ac;
    const update = (fn: (t: AgentTurn) => AgentTurn) => this.recompute({ live: this.state.live.map((t) => (t.requestId === requestId ? fn(t) : t)) });
    this.recompute({ live: [...this.state.live, newTurn(requestId, text)], running: true, error: null });
    try {
      await this.deps.api.agent(this.workspaceId, { prompt: text, model, requestId }, { signal: ac.signal, onEvent: (e) => update((t) => applyAgentEvent(t, e)) });
      update((t) => finishStream(t, ac.signal.aborted));
    } catch (e) {
      if (isAbort(e) || ac.signal.aborted) update((t) => finishStream(t, true));
      else update((t) => ({ ...t, status: 'error', error: toMessage(e) }));
    } finally {
      this.abort = null; this.set({ running: false });
      await this.loadHistory(); // the backend persisted the prompt and final answer: pull the real rows
    }
  }
  cancel() { this.abort?.abort(); }
}

// ===================================================================================================================== terminal
export type BgProcess = { pid: string; command: string };
export type TerminalState = { buffer: TermBuffer; running: boolean; processId: string | null; background: BgProcess[]; error: string | null; cwd: string };

/** Streamed command runner (NOT a PTY): each command is its own `bash -lc`, so `cd` does not persist; use the working-directory field. */
export class TerminalSession extends Store<TerminalState> {
  private abort: AbortController | null = null;
  constructor(private workspaceId: string, private api: Pick<Api, 'exec' | 'sendInput' | 'interrupt' | 'kill'>) {
    super({ buffer: emptyBuffer(), running: false, processId: null, background: [], error: null, cwd: '.' });
  }
  private out(kind: TermLine['kind'], text: string) { this.set((s) => ({ buffer: appendTerminal(s.buffer, kind, text) })); }
  setCwd(cwd: string) { this.set({ cwd }); }
  clear() { if (!this.state.running) this.set({ buffer: emptyBuffer() }); }

  async run(command: string, background = false): Promise<void> {
    const cmd = command.trim();
    if (!cmd || this.state.running) return;
    const ac = new AbortController(); this.abort = ac;
    this.set({ running: true, processId: null, error: null });
    this.out('in', `$ ${cmd}\n`);
    let sawExit = false;
    try {
      await this.api.exec(this.workspaceId, { command: cmd, background, ...(this.state.cwd && this.state.cwd !== '.' ? { cwd: this.state.cwd } : {}) }, {
        signal: ac.signal,
        onEvent: (e) => {
          if (e.type === 'start') { this.set({ processId: e.processId }); if (background) { this.set((s) => ({ background: [...s.background, { pid: e.processId, command: cmd }] })); this.out('sys', `[started in background · pid ${e.processId}]\n`); } }
          else if (e.type === 'stdout') this.out('out', e.data);
          else if (e.type === 'stderr') this.out('err', e.data);
          else if (e.type === 'exit') { sawExit = true; this.set((s) => ({ buffer: flushPartial(s.buffer) })); this.out('sys', `[exit ${e.code} · ${(e.durationMs / 1000).toFixed(1)}s]\n`); }
          else if (e.type === 'error') { this.set((s) => ({ buffer: flushPartial(s.buffer), error: e.message })); this.out('sys', `[error] ${e.message}\n`); }
        },
      });
      if (!background && !sawExit && !ac.signal.aborted && !this.state.error) this.out('sys', '[stream ended without an exit code — result unconfirmed]\n');
    } catch (e) {
      if (isAbort(e) || ac.signal.aborted) { this.set((s) => ({ buffer: flushPartial(s.buffer) })); this.out('sys', '[cancelled]\n'); }
      else { this.set({ error: toMessage(e) }); this.out('sys', `[error] ${toMessage(e)}\n`); }
    } finally { this.abort = null; this.set({ running: false, processId: null }); }
  }

  /** Cancels the streaming request; the backend kills the foreground process when the connection closes. */
  cancel() { this.abort?.abort(); }

  private async signal(fn: 'interrupt' | 'kill' | 'sendInput', pid: string | null, data?: string) {
    if (!pid) return;
    try { if (fn === 'sendInput') await this.api.sendInput(this.workspaceId, pid, data ?? ''); else await this.api[fn](this.workspaceId, pid); this.set({ error: null }); }
    catch (e) { this.set({ error: toMessage(e) }); }
  }
  async sendInput(text: string, pid = this.state.processId) { if (!pid) return; this.out('in', `${text}\n`); await this.signal('sendInput', pid, `${text}\n`); }
  async interrupt(pid = this.state.processId) { await this.signal('interrupt', pid); if (pid) this.out('sys', '^C\n'); }
  async kill(pid = this.state.processId) {
    await this.signal('kill', pid);
    this.set((s) => ({ background: s.background.filter((b) => b.pid !== pid) }));
    if (pid) this.out('sys', `[killed pid ${pid}]\n`);
  }
}

// ===================================================================================================================== editor
export type EditorState = { path: string | null; file: FileContent | null; text: string; loading: boolean; saving: boolean; error: string | null; conflict: boolean; savedAt: number | null };

export class EditorSession extends Store<EditorState> {
  constructor(private workspaceId: string, private api: Pick<Api, 'read' | 'write'>) {
    super({ path: null, file: null, text: '', loading: false, saving: false, error: null, conflict: false, savedAt: null });
  }
  get dirty() { const s = this.state; return !!s.file && s.text !== s.file.content; }
  get readOnly() { const f = this.state.file; return !f || f.truncated || f.binary; }

  /** Returns false (and does nothing) when there are unsaved edits and `force` is not set — the UI asks the user first. */
  async open(path: string, force = false): Promise<boolean> {
    if (!force && this.dirty && this.state.path !== path) return false;
    this.set({ path, file: null, text: '', loading: true, error: null, conflict: false, savedAt: null });
    try { const f = await this.api.read(this.workspaceId, path); this.set({ file: f, text: f.content, loading: false }); }
    catch (e) { this.set({ loading: false, error: toMessage(e) }); }
    return true;
  }
  edit(text: string) { if (!this.readOnly) this.set({ text, savedAt: null }); }
  discard() { const f = this.state.file; if (f) this.set({ text: f.content, error: null, conflict: false }); }
  async reload() { const p = this.state.path; if (p) await this.open(p, true); }
  close() { this.set({ path: null, file: null, text: '', error: null, conflict: false, savedAt: null }); }

  /** `overwrite` skips the version check (used after the user confirms a version_conflict). */
  async save(overwrite = false): Promise<boolean> {
    const { file, text, saving } = this.state;
    if (!file || saving || this.readOnly || !this.dirty) return false;
    this.set({ saving: true, error: null, conflict: false });
    try {
      const r = await this.api.write(this.workspaceId, file.path, text, overwrite ? undefined : file.version);
      this.set({ file: { ...file, content: text, size: new TextEncoder().encode(text).byteLength, version: r.version ?? file.version }, savedAt: Date.now() });
      return true;
    } catch (e) {
      this.set({ error: toMessage(e), conflict: e instanceof ApiError && e.code === 'version_conflict' });
      return false;
    } finally { this.set({ saving: false }); }
  }
}
