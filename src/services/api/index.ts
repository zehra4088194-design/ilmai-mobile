import { File } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
import { env } from '@/config/env';
import type {
  BillingPlan, ConversationDetail, ImageGenerateBody, ImageGenerationResult, ImageModelsResponse, ProjectDetail, VideoCreateBody, VideoJob, VideoModelsResponse, ConversationSummary, Folder, LibraryAsset, Me, MediaAsset, ModelsResponse, Project, Subscription, ThinkingEffort, UserFeature,
} from '@/types/api';
import { supabase } from '../supabase';
import { ApiClient } from './client';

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
  get: () => api.get<Me>('/api/me'),
  features: () => api.get<{ features: UserFeature[] }>('/api/features').then((r) => r.features),
  models: () => api.get<ModelsResponse>('/api/models'),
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
    const bytes = await new File(file.uri).bytes();
    const { assetId } = await api.post<{ assetId: string }>('/api/media/upload-url', { mime: file.mimeType, size: bytes.byteLength, name: file.name });
    await api.postBytes(`/api/media/${assetId}/upload`, bytes, file.mimeType, { signal });
    await api.patch(`/api/media/${assetId}`, {});
    return assetId;
  },
  signedUrl: (id: string) => api.get<MediaAsset>(`/api/media/${id}`),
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
export const billingApi = {
  plans: () => api.get<{ plans: BillingPlan[] }>('/api/billing/plans').then((r) => r.plans),
  subscriptions: () => api.get<{ subscriptions: Subscription[] }>('/api/billing/subscription').then((r) => r.subscriptions),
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
