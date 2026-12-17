import { File } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
import { env } from '@/config/env';
import type {
  CreativeLocation, SiteCreative, UsageSummary, ConversationDetail, ImageGenerateBody, ImageGenerationResult, ImageModelsResponse, ProjectDetail, VideoCreateBody, VideoJob, VideoModelsResponse, ConversationSummary, Folder, LibraryAsset, Me, MediaAsset, ModelsResponse, Project, ThinkingEffort, UserFeature, PresentationResult, PresentationDeck, StudioLanguage, GammaStatus, GammaResult, TestConfig, TestHistoryItem, TestPolicy, TestPaper, StudentPaper, TestAnswer, TestExport, QuestionKind, QuizDetail, WebsiteResponse, WebsiteProject, WebsiteBuildCheck,
} from '@/types/api';
import { supabase } from '../supabase';
import { ApiClient } from './client';
import { createNdjsonParser } from '@/utils/ndjson';
import type { AgentBody, AgentEvent, ExecEvent, FileContent, FileEntry, PreviewResult, SearchHit, Workspace } from '@/types/workspace';

export { ApiError, toMessage } from './errors';

/** The single API client. Components never build URLs; they call the typed functions below. */
export const api = new ApiClient({
  baseUrl: env.apiBaseUrl,
  getToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
  onUnauthorized: async () => {
    const { data, error } = await supabase.auth.refreshSession();
    return !error && !!data.session;
  },
});

export const meApi = {
  get: () => api.get<Me>('/api/me', { retries: 0, timeoutMs: 4500 }),
  features: () => api.get<{ features: UserFeature[] }>('/api/features').then((r) => r.features),
  models: () => api.get<ModelsResponse>('/api/models'),
};

/** The same admin-managed public creative catalog used by the website. */
export const creativesApi = {
  list: (location: CreativeLocation) => api.get<{ creatives: SiteCreative[] }>('/api/creatives', { query: { location } }).then((r) => r.creatives ?? []),
};

export const conversationsApi = {
  list: () => api.get<{ conversations: ConversationSummary[] }>('/api/conversations').then((r) => r.conversations),
  get: (id: string) => api.get<ConversationDetail>(`/api/conversations/${id}`),
  create: (b: { firstMessage?: string; model?: string; mode?: string | null; attachmentIds?: string[] }) => api.post<{ id: string; userMessageId?: string }>('/api/conversations', b),
  addMessage: (id: string, b: { content: string; attachmentIds?: string[] }) => api.post<{ id: string }>(`/api/conversations/${id}/messages`, b),
  patch: (id: string, b: { title?: string; pinned?: boolean; archived?: boolean; folderId?: string | null }) => api.patch<{ ok: true }>(`/api/conversations/${id}`, b),
  remove: (id: string) => api.delete<{ ok: true }>(`/api/conversations/${id}`),
};

export const foldersApi = {
  list: () => api.get<{ folders: Folder[] }>('/api/chat-folders').then((r) => r.folders),
  create: (b: { name: string; color?: string }) => api.post<{ folder: Folder }>('/api/chat-folders', b).then((r) => r.folder),
  update: (id: string, b: { name?: string; color?: string }) => api.patch<{ folder: Folder }>(`/api/chat-folders/${id}`, b).then((r) => r.folder),
  remove: (id: string) => api.delete<{ ok?: true }>(`/api/chat-folders/${id}`),
};

export type ChatStreamArgs = { conversationId: string; userMessageId: string; model: string; multi: boolean; thinking?: ThinkingEffort };
export const chatApi = {
  /** Streams one model's answer; the server persists it before the stream closes. */
  stream: (a: ChatStreamArgs, h: { onText: (t: string) => void; onHeaders?: (h: Headers) => void; signal?: AbortSignal }) => api.stream('/api/chat', a, h),
  suggest: (user: string, assistant: string) => api.post<{ suggestions?: string[] }>('/api/suggest', { user: user.slice(0, 4000), assistant: assistant.slice(0, 20000) }).then((r) => r.suggestions ?? []),
  summarize: (b: { conversationId: string; userMessageId: string; answerIds: string[] }) => api.post<{ summary: string; messageId: string; answerIds: string[] }>('/api/compare/summary', b, { timeoutMs: 60000 }),
};

export type PickedFile = { uri: string; name: string; mimeType: string };
export const mediaApi = {
  limits: () => api.get<Record<string, unknown>>('/api/media/upload-url'),
  /** 3-step upload contract from the web API: declare -> raw bytes -> finalise. Returns the asset id to pass as `attachmentIds`. */
  async upload(file: PickedFile, signal?: AbortSignal): Promise<string> {
    const source = new File(file.uri);
    const size = source.size;
    if (!Number.isSafeInteger(size) || size <= 0) throw new Error('The selected file is empty or unavailable. Select it again.');
    // Let the server reject invalid types and oversized files before allocating the file in JS memory.
    const { assetId, uploadProtocol } = await api.post<{ assetId: string; uploadProtocol?: string }>('/api/media/upload-url', { mime: file.mimeType, size, name: file.name }, { signal });
    if (uploadProtocol !== 'same-origin-b2-v2' || !/^[0-9a-f-]{36}$/i.test(assetId)) throw new Error('The file upload server needs an update. Please retry after the latest Online deployment.');
    const bytes = await source.bytes();
    if (bytes.byteLength !== size) throw new Error('The selected file changed while uploading. Select it again.');
    await api.postBytes(`/api/media/${assetId}/upload`, bytes, file.mimeType, { signal });
    await api.patch(`/api/media/${assetId}`, {});
    return assetId;
  },
  signedUrl: (id: string) => api.get<MediaAsset>(`/api/media/${id}`),
  remove: (id: string) => api.delete<{ ok: true }>(`/api/media/${id}`),
};

export const projectsApi = {
  list: () => api.get<{ projects: Project[] }>('/api/projects').then((r) => r.projects),
  create: (b: { name: string; description?: string }) => api.post<{ project: Project }>('/api/projects', b).then((r) => r.project),
  get: (id: string) => api.get<ProjectDetail>(`/api/projects/${id}`),
  update: (id: string, b: { name?: string; description?: string; status?: 'active' | 'archived' }) => api.patch<{ project: Project }>(`/api/projects/${id}`, b),
  remove: (id: string) => api.delete<{ ok?: true }>(`/api/projects/${id}`),
  addAssets: (id: string, assetIds: string[]) => api.post<{ ok: true; linked: number }>(`/api/projects/${id}/assets`, { assetIds }),
  removeAsset: (id: string, assetId: string) => api.request<{ ok: true }>('DELETE', `/api/projects/${id}/assets`, { body: { assetId } }),
};
export const libraryApi = {
  list: (q: { kind?: string; q?: string; projectId?: string } = {}) => api.get<{ assets: LibraryAsset[] }>('/api/library', { query: q }).then((r) => r.assets),
};
export { sharedBillingApi as billingApi } from '../sharedBilling';

/** `/api/usage` (added by docs/backend-patches/web-usage-api.patch): the website's Usage page as JSON. */
export const usageApi = {
  get: (days = 30, limit?: number) => api.get<UsageSummary>('/api/usage', { query: { days, limit } }),
};

export const newRequestId = (): string => randomUUID();

export const imageApi = {
  models: () => api.get<ImageModelsResponse>('/api/models/images'),
  /** One long request (server allows up to ~5 min). Reuse the same `requestId` when retrying: the server de-duplicates it. */
  generate: (body: ImageGenerateBody, signal?: AbortSignal) => api.post<ImageGenerationResult>('/api/generate/image', body, { signal, timeoutMs: 290_000, retries: 0 }),
};

export const videoApi = {
  models: () => api.get<VideoModelsResponse>('/api/models/videos'),
  list: () => api.get<{ jobs: VideoJob[] }>('/api/generate/video').then((r) => r.jobs),
  create: (body: VideoCreateBody) => api.post<{ job: VideoJob; duplicate?: boolean }>('/api/generate/video', body).then((r) => r.job),
  get: (id: string) => api.get<{ job: VideoJob }>(`/api/generate/video/${id}`).then((r) => r.job),
};

export const presentationApi = {
  gammaStatus: () => api.get<GammaStatus>('/api/generate/presentation/gamma'),
  generate: (body: { requestId: string; topic: string; slides: number; language: StudioLanguage; model?: string }) =>
    api.post<PresentationResult>('/api/generate/presentation', body, { timeoutMs: 150000, retries: 0 }),
  startGamma: (body: { requestId: string; topic: string; slides: number; language: StudioLanguage; exportAs?: 'pptx'|'pdf'|null; themeId?: string; imageStyle: 'illustration'|'photorealistic'|'3D'|'lineArt'; textAmount: 'brief'|'medium'|'detailed'|'extensive' }) =>
    api.post<{ status: 'pending'|'completed'; generationRequestId?: string } & Partial<GammaResult>>('/api/generate/presentation/gamma', body, { timeoutMs: 45000, retries: 0 }),
  gammaProgress: (id: string) => api.get<{ status: 'pending'|'completed'|'failed'; progress?: string; error?: string } & Partial<GammaResult>>(`/api/generate/presentation/gamma/${encodeURIComponent(id)}`),
  export: (body: { format: 'pptx'|'pdf'; language: StudioLanguage; theme: 'emerald'|'midnight'|'sand'; deck: PresentationDeck }) =>
    api.postRaw('/api/generate/presentation/export', body, { timeoutMs: 150000 }),
};

export const testStudioApi = {
  list: () => api.get<{ papers: TestHistoryItem[]; policy: TestPolicy; credits: number; isAdmin: boolean }>('/api/test-studio'),
  generate: (body: TestConfig & { requestId: string; model?: string }) =>
    api.post<{ paper: StudentPaper; warnings: string[] }>('/api/generate/test', body, { timeoutMs: 210000, retries: 0 }),
  get: (id: string) => api.get<{ paper: TestPaper }>(`/api/test-studio/${id}`),
  answers: (id: string) => api.get<{ answers: TestAnswer[]; stale: string[]; missing: string[]; complete: boolean; validationError: string | null }>(`/api/test-studio/${id}/answers`),
  save: (id: string, body: { expectedVersion: number; config: TestConfig; questions: TestPaper['questions']; replacements: Omit<TestAnswer, 'revision'>[] }) =>
    api.patch<{ saved: unknown; invalidatedAnswers: string[] }>(`/api/test-studio/${id}`, body),
  regenerate: (id: string, body: { requestId: string; expectedVersion: number; scope: 'question'|'category'|'full'; questionId?: string; category?: QuestionKind; model?: string }) =>
    api.post<{ paper: StudentPaper; warnings: string[] }>(`/api/test-studio/${id}/regenerate`, body, { timeoutMs: 210000, retries: 0 }),
  exports: (id: string) => api.get<{ exports: TestExport[] }>(`/api/test-studio/${id}/export`),
  createExport: (id: string, documentType: TestExport['documentType']) =>
    api.post<{ exportId: string; documentType: string; version: number; fileSizeBytes: number; downloadUrl: string }>(`/api/test-studio/${id}/export`, { documentType }, { timeoutMs: 150000, retries: 0 }),
  remove: (id: string) => api.delete<{ ok: true }>(`/api/test-studio/${id}`),
};

export const quizApi = {
  generate: (body: { topic: string; count: number; difficulty: 'easy'|'medium'|'hard'; kind: 'mcq'|'tf'|'mixed'; language: string; context?: string; conversationId?: string }) =>
    api.post<{ conversationId: string; messageId?: string; quizId: string; content: string }>('/api/quiz/generate', body, { timeoutMs: 150000, retries: 0 }),
  get: (id: string) => api.get<QuizDetail>(`/api/quiz/${id}`),
  attempt: (id: string, answers: number[], durationS: number) => api.post<{ score: number; total: number }>(`/api/quiz/${id}/attempt`, { answers, durationS }),
};

export const websiteApi = {
  async generate(body: {
    requestId: string; model: string; websiteName: string; idea: string; industry: string; audience: string; goal: string;
    pages: string[]; style: string; primaryColor: string; accentColor: string; language: string; tone: string; features: string[];
    contentDetails?: string; referenceSite?: string; contactDetails?: string;
  }): Promise<WebsiteResponse> {
    let raw = '';
    await api.stream('/api/generate/website', body, { onText: (chunk) => { raw += chunk; }, timeoutMs: 570000 });
    const frames = raw.split(/\r?\n/).filter((line) => line.startsWith('data:'));
    const frame = frames.at(-1);
    if (!frame) throw new Error('Website generation ended without a response. Check the server logs and try again.');
    const envelope = JSON.parse(frame.slice(5).trim()) as { status: number; body: string };
    const result = JSON.parse(envelope.body) as WebsiteResponse & { error?: string };
    if (envelope.status < 200 || envelope.status >= 300) throw new Error(result.error || 'Website generation failed.');
    return result;
  },
  verify: (requestId: string, project: WebsiteProject) =>
    api.post<{ buildCheck: WebsiteBuildCheck }>('/api/generate/website/verify', { requestId, project }, { timeoutMs: 360000, retries: 0 }),
};

/** `/api/prompt/enhance`: rewrites a prompt so the model can answer it more accurately (same language/script). */
export const promptApi = {
  enhance: (prompt: string) => api.post<{ prompt: string; model: string }>('/api/prompt/enhance', { prompt }).then((r) => r.prompt),
};

/**
 * AI Workspace (persistent per-conversation E2B sandbox). Every call goes through the authenticated ApiClient
 * (Bearer token + one refresh on 401). Endpoints and bodies are copied from ilmai.online `src/app/api/workspaces/**`.
 */
export type NdjsonHandlers<E> = { onEvent: (e: E) => void; onMalformed?: (line: string) => void; signal?: AbortSignal };
async function streamNdjson<E>(path: string, body: unknown, h: NdjsonHandlers<E>, timeoutMs: number): Promise<void> {
  const parser = createNdjsonParser<E>(h.onEvent, h.onMalformed);
  await api.stream(path, body, { onText: (t) => parser.push(t), signal: h.signal, timeoutMs });
  parser.end();
}
const ws = (id: string) => `/api/workspaces/${encodeURIComponent(id)}`;

export const workspaceApi = {
  /** Read-only lookup. Never creates a sandbox; `null` when the conversation has no workspace yet. */
  lookup: (conversationId: string) => api.get<{ workspace: Workspace | null }>(`/api/workspaces/by-conversation/${encodeURIComponent(conversationId)}`).then((r) => r.workspace),
  /** Idempotent create-or-resume (backend de-duplicates; safe to retry). */
  ensure: (conversationId: string) => api.post<{ workspace: Workspace }>(`/api/workspaces/by-conversation/${encodeURIComponent(conversationId)}`, {}, { timeoutMs: 125_000, retries: 0 }).then((r) => r.workspace),
  get: (id: string) => api.get<{ workspace: Workspace }>(ws(id)).then((r) => r.workspace),
  checkpoint: (id: string) => api.post<{ workspace: Workspace }>(`${ws(id)}/checkpoint`, {}, { timeoutMs: 185_000, retries: 0 }).then((r) => r.workspace),

  /** NDJSON AgentEvent stream. `requestId` must be unique per run (the backend charges credits once per requestId). */
  agent: (id: string, body: AgentBody, h: NdjsonHandlers<AgentEvent>) => streamNdjson<AgentEvent>(`${ws(id)}/agent`, body, h, 305_000),
  exec: (id: string, body: { command: string; cwd?: string; background?: boolean; timeout_seconds?: number }, h: NdjsonHandlers<ExecEvent>) => streamNdjson<ExecEvent>(`${ws(id)}/terminal/exec`, body, h, 310_000),
  sendInput: (id: string, processId: string, data: string) => api.post<{ ok: true }>(`${ws(id)}/terminal/input`, { processId, data }, { retries: 0 }),
  interrupt: (id: string, processId: string) => api.post<{ ok: true }>(`${ws(id)}/terminal/interrupt`, { processId }, { retries: 0 }),
  kill: (id: string, processId: string) => api.post<{ ok: true }>(`${ws(id)}/terminal/kill`, { processId }, { retries: 0 }),

  list: (id: string, path = '.') => api.get<{ entries: FileEntry[] }>(`${ws(id)}/files`, { query: { path } }).then((r) => r.entries),
  read: (id: string, path: string) => api.get<FileContent>(`${ws(id)}/files/content`, { query: { path } }),
  /** `version` (from `read`) makes the backend reject the save with 409 `version_conflict` if the file changed meanwhile. */
  write: (id: string, path: string, content: string, version?: string) => api.post<{ ok: true; version: string }>(`${ws(id)}/files/write`, { path, content, ...(version ? { version } : {}) }, { retries: 0 }),
  mkdir: (id: string, path: string) => api.post<{ ok: true }>(`${ws(id)}/files/mkdir`, { path }, { retries: 0 }),
  remove: (id: string, path: string) => api.post<{ ok: true }>(`${ws(id)}/files/delete`, { path }, { retries: 0 }),
  move: (id: string, from: string, to: string) => api.post<{ ok: true }>(`${ws(id)}/files/move`, { from, to }, { retries: 0 }),
  search: (id: string, q: string) => api.get<{ hits: SearchHit[] }>(`${ws(id)}/files/search`, { query: { q } }).then((r) => r.hits),
  upload: (id: string, path: string, bytes: Uint8Array, signal?: AbortSignal) => api.postBytes<{ ok: true }>(`${ws(id)}/files/upload?path=${encodeURIComponent(path)}`, bytes, 'application/octet-stream', { signal }),
  download: (id: string, path: string, signal?: AbortSignal) => api.postRaw(`${ws(id)}/files/download`, { path }, { signal }).then((r) => r.bytes),

  /** The backend only returns a URL after verifying the port is listening inside this sandbox (409 `port_not_listening` otherwise). */
  preview: (id: string, port: number) => api.post<PreviewResult>(`${ws(id)}/preview`, { port }, { retries: 0, timeoutMs: 30_000 }),
};
