/** Shapes taken from the web repo's route handlers (see docs/EXISTING_APP_AUDIT.md). Nothing here is invented. */
export type Plan = 'free' | 'pro' | 'elite';
export type Tier = 'free' | 'pro' | 'elite';

export type Me = {
  // Older servers omit these fields. Never infer ad permission from plan alone.
  adEligible?: boolean;
  adVerifiedAt?: number | null;
  id: string; email: string | null; name: string | null; plan: Plan; credits: number; isAdmin: boolean; preferredModel: string | null;
};

export type ModelInfo = {
  id: string; name: string; provider: string; context: number;
  pricePromptPerM: number; priceCompletionPerM: number; isFree: boolean; tier: Tier;
  enabled: boolean; isDefault: boolean; vision: boolean; documents?: boolean; outputModalities?: string[]; sort: number; locked: boolean;
};
export type ModelsResponse = { default: string | null; multi: boolean; maxParallel: number; models: ModelInfo[] };

/** Public creative catalog returned by the existing web /api/creatives endpoint. */
export type CreativeLocation = 'banner' | 'image_template' | 'video_template';
export type SiteCreative = {
  id: string; title: string | null; altText: string | null; location: CreativeLocation;
  templatePrompt: string | null; mime: string; url: string;
};

export type FeatureState = 'active' | 'locked_plan' | 'coming_soon' | 'hidden';
export type UserFeature = { key: string; label: string; description: string; icon: string; min_plan: Plan; state: FeatureState; sort_order: number };

export type ConversationSummary = { id: string; title: string; model: string | null; mode: string | null; pinned: boolean; folder_id: string | null; updated_at: string };
export type Attachment = { asset_id: string; name?: string; mime?: string; kind?: string; size?: number; [k: string]: unknown };
export type MessageRole = 'user' | 'assistant' | 'system';
export type MessageRow = {
  id: string; role: MessageRole; content: string; model: string | null; attachments: Attachment[] | null;
  prompt_tokens: number | null; completion_tokens: number | null; cost_usd: number | null;
  meta: { kind?: string; turn?: string; requested_model?: string; provider?: string; [k: string]: unknown } | null; created_at: string;
};
export type ConversationDetail = { conversation: { id: string; title: string; mode: string | null; model: string | null }; messages: MessageRow[] };

export type Folder = { id: string; name: string; color: string; created_at: string; updated_at: string };
export const FOLDER_COLORS = ['#22c55e', '#a78bfa', '#f472b6', '#60a5fa', '#f59e0b', '#22d3ee', '#fb7185', '#a3e635'] as const;

export type ThinkingEffort = 'low' | 'medium' | 'high';

export type UploadLimits = Record<string, unknown>;
export type MediaAsset = { id: string; kind: string; mime: string; name: string; url: string; expiresIn: number };

export type Project = { id: string; name: string; description: string; status: string; created_at: string; updated_at: string; assetCount: number };
export const LIBRARY_KINDS = ['all', 'image', 'video', 'audio', 'pdf', 'pptx', 'docx', 'file'] as const;
export type LibraryKind = typeof LIBRARY_KINDS[number];
export type LibraryAsset = { id: string; kind: string; mime: string; sizeBytes: number; name: string; prompt: string | null; model: string | null; createdAt: string; downloadUrl: string };

export type BillingPlan = {
  id: string; name: string; description: string | null; currency: string; price_amount: number; credits_per_period: number;
  period_days: number; active: boolean; display_features: string[] | null; sort_order: number; paddleAvailable: boolean; payproAvailable: boolean;
  tier?: 'FREE' | 'PRO' | 'ELITE'; cycle?: string; prices?: { currency: string; amount: number; provider: string }[];
};
export type Subscription = Record<string, unknown> & { id: string; status?: string; provider?: string };

/** ---- Photo Studio (GET /api/models/images, POST /api/generate/image) ---- */
export type ImageModelInfo = {
  id: string; name: string; description?: string; provider?: string;
  /** Capability aliases the model accepts: negative_prompt, image_urls, aspect_ratio, resolution, quality, output_format, n */
  parameters: string[];
  parameterOptions: { aspect_ratio: string[]; resolution: string[]; quality: string[]; output_format: string[]; n: string[] };
  inputModalities?: string[];
};
export type ImageModelsResponse = { models: ImageModelInfo[]; defaultModel: string | null };
export type GeneratedAsset = { id: string; kind: string; mime: string; sizeBytes: number; createdAt: string; url: string };
export type ImageGenerationResult = { assets: GeneratedAsset[]; model: string; creditsCharged: number };
export type ImageGenerateBody = {
  requestId: string; prompt: string; negativePrompt?: string; model?: string; aspectRatio?: string; resolution?: string; quality?: string;
  outputFormat?: 'png' | 'jpeg' | 'webp' | 'avif'; count?: number; referenceAssetIds?: string[];
};

/** ---- Video Studio (GET /api/models/videos, /api/generate/video[/:id]) ---- */
export type VideoModelInfo = {
  id: string; name: string; description?: string; provider?: string;
  supportedAspectRatios: string[]; supportedDurations: number[]; supportedResolutions: string[]; supportedFrameImages: string[]; generateAudio: boolean;
};
export type VideoModelsResponse = { models: VideoModelInfo[]; defaultModel: string | null; creditsPerSecond: number; maxDuration: number; maxReferenceMb: number };
export type VideoJobStatus = 'queued' | 'submitted' | 'processing' | 'downloading' | 'storing' | 'ready' | 'failed' | 'cancelled' | 'expired';
export type VideoJob = { id: string; status: VideoJobStatus; model: string | null; prompt: string; error: string | null; creditsCharged: number | null; createdAt: string; completedAt?: string | null; downloadUrl: string | null };
export const VIDEO_TERMINAL: readonly VideoJobStatus[] = ['ready', 'failed', 'cancelled', 'expired'];
export type VideoCreateBody = { requestId: string; prompt: string; model?: string; duration?: number; aspectRatio?: string; resolution?: string; generateAudio?: boolean; firstFrameAssetId?: string };

export type ProjectAsset = LibraryAsset & { addedAt: string };
export type ProjectDetail = { project: Omit<Project, 'assetCount'>; assets: ProjectAsset[] };

/** ---- Native education tools (schemas matched to ilmai.online API routes) ---- */
export type StudioLanguage = 'English' | 'Urdu' | 'Roman Urdu';
export type PresentationSlide = {
  type: 'title' | 'bullets' | 'two_column' | 'quote' | 'closing';
  title: string; bullets: string[]; left: string[]; right: string[]; quote: string; notes: string;
};
export type PresentationDeck = { title: string; slides: PresentationSlide[] };
export type PresentationResult = { deck: PresentationDeck; model: string; provider?: string; creditsCharged: number; language: StudioLanguage; generatedAt: string };
export type GammaTheme = { id: string; name: string };
export type GammaStatus = { configured: boolean; themes: GammaTheme[] };
export type GammaResult = {
  gammaUrl: string; exportUrl?: string | null; exportAs?: 'pptx' | 'pdf' | null;
  gammaCreditsDeducted?: number | null; gammaCreditsRemaining?: number | null;
  creditsCharged: number; slideCount?: number | null;
};

export type QuestionKind = 'mcq' | 'short' | 'long';
export type TestConfig = {
  topic: string; prompt: string; sourceIds: string[]; title: string; subject: string; grade: string;
  language: StudioLanguage; difficulty: 'easy' | 'medium' | 'hard' | 'mixed';
  mcq: number; short: number; long: number; duration: number;
  marks: { mcq: number; short: number; long: number };
  negativeMarking: number; instructions: string; supplementSources: boolean;
  includeAnswerKey: boolean; includeExplanations: boolean; includeMarking: boolean; questionOrder: 'grouped' | 'mixed';
};
export type TestQuestion = { id: string; revision: number; type: QuestionKind; question: string; options: string[]; marks: number; sourceReference: string };
export type TestAnswer = {
  questionId: string; revision: number; correctOption: number | null; modelAnswer: string; explanation: string;
  markingScheme: { point: string; marks: number }[]; sourceConfidence: 'supported' | 'uncertain';
};
export type StudentPaper = {
  id: string; version: number; config: TestConfig; questions: TestQuestion[];
  totalMarks: number; counts: Record<QuestionKind, number>;
};
export type TestPaper = StudentPaper & { title: string; status: string; warnings: string[]; createdAt: string; updatedAt: string };
export type TestPolicy = {
  generation_cost: number; regeneration_cost: number; max_questions: number; max_sources: number; max_source_mb: number;
  daily_limit: number; monthly_limit: number; pdf_export: boolean; default_model?: string;
};
export type TestHistoryItem = {
  id: string; title: string; status: string; version: number; counts: Record<QuestionKind, number>;
  total_marks: number; created_at: string; updated_at: string;
};
export type TestExport = { id: string; documentType: 'question_paper' | 'answer_key' | 'teacher_copy'; version: number; status: string; createdAt: string; downloadUrl: string | null };

export type QuizQuestion = { type: 'mcq' | 'tf'; question: string; options: string[]; answer: number; explanation: string };
export type QuizDetail = {
  quiz: { id: string; topic: string; config: { count: number; difficulty: 'easy'|'medium'|'hard'; kind: 'mcq'|'tf'|'mixed'; language: string }; questions: QuizQuestion[]; created_at: string };
  lastAttempt: { answers: number[]; score: number; total: number; created_at: string } | null;
};
export type WebsiteProject = { projectName: string; summary: string; files: { path: string; content: string }[]; nextSteps: string[] };
export type WebsiteBuildCheck = { status: 'pending'|'passed'|'failed'|'unavailable'; phase: string; durationMs: number; summary: string; details?: string; repairAttempts?: number };
export type WebsiteResponse = { project: WebsiteProject; model: string; creditsCharged: number; buildCheck: WebsiteBuildCheck; createdAt: string };

export type PaymentRecord = {
  id: string; provider: string; plan_id: string | null; amount: number | string; currency: string; status: string;
  created_at: string; paid_at: string | null; payment_method: string | null; provider_reference: string | null;
};
export type UsageRow = {
  id: string; kind: string; model: string | null; provider: string | null; tokens: number; costUsd: number; costPkr: number | null;
  creditMultiplier: number; planCredits: number; walletCredits: number; credits: number; status: string; error: string | null; createdAt: string;
};
export type UsageSummary = {
  days: number;
  totals: { credits: number; costUsd: number; costPkr: number; tokens: number; hasPkrSnapshot: boolean };
  balances: { plan: number; wallet: number; total: number; periodEnd: string | null; planId: string };
  rows: UsageRow[];
};
