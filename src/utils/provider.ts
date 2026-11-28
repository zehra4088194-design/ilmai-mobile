/** Ported from the web repo's lib/provider-meta.ts (client-safe helpers). */
const NAMES: Record<string, string> = {
  ilmai: 'Ilm AI', 'ai router': 'Ilm AI Auto', openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google', perplexity: 'Perplexity',
  deepseek: 'DeepSeek', 'meta-llama': 'Meta', mistralai: 'Mistral', qwen: 'Qwen', 'x-ai': 'xAI', cohere: 'Cohere', amazon: 'Amazon',
  microsoft: 'Microsoft', nvidia: 'NVIDIA', moonshotai: 'Moonshot AI', minimax: 'MiniMax', 'z-ai': 'Z.AI', bytedance: 'ByteDance',
  ai21: 'AI21', writer: 'Writer', nousresearch: 'Nous Research', 'arcee-ai': 'Arcee AI', liquid: 'Liquid AI',
};
export const providerKey = (p: string | null | undefined): string => (p ?? '').trim().replace(/^~+/, '').toLowerCase();
export const providerFromModelId = (id: string | null | undefined): string => (!id || !id.includes('/') ? '' : providerKey(id.split('/')[0]));
export function providerName(p: string | null | undefined): string {
  const k = providerKey(p);
  if (!k) return '';
  return NAMES[k] ?? k.split(/[-_\s]+/).map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
}
export const cleanModelName = (n: string | null | undefined): string => (n ?? '').replace(/^[^:]+:\s*/, '').replace(/\s*\(free\)\s*$/i, '').trim();
export const formatContext = (n: number): string => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));
