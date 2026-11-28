import { env } from '@/config/env';

/** Provider marks are fetched from the same public asset paths as the web client. */
type Pair = { light: string; dark: string };

const base = `${env.siteUrl}/providers`;

export const PROVIDER_LOGOS: Record<string, Pair> = {
  'aion-labs': { light: `${base}/aion-labs-light.png`, dark: `${base}/aion-labs-dark.png` },
  'anthracite-org': { light: `${base}/anthracite-org-light.png`, dark: `${base}/anthracite-org-dark.png` },
  'anthropic': { light: `${base}/anthropic-light.svg`, dark: `${base}/anthropic-dark.svg` },
  'cognitivecomputations': { light: `${base}/cognitivecomputations-light.png`, dark: `${base}/cognitivecomputations-dark.png` },
  'deepseek': { light: `${base}/deepseek-light.svg`, dark: `${base}/deepseek-dark.svg` },
  'elorian': { light: `${base}/elorian-light.png`, dark: `${base}/elorian-dark.png` },
  'google': { light: `${base}/google-light.svg`, dark: `${base}/google-dark.svg` },
  'inclusionai': { light: `${base}/inclusionai-light.png`, dark: `${base}/inclusionai-dark.png` },
  'meta-llama': { light: `${base}/meta-llama-light.svg`, dark: `${base}/meta-llama-dark.svg` },
  'mistralai': { light: `${base}/mistralai-light.svg`, dark: `${base}/mistralai-dark.svg` },
  'moonshotai': { light: `${base}/moonshotai-light.svg`, dark: `${base}/moonshotai-dark.svg` },
  'openai': { light: `${base}/openai-light.svg`, dark: `${base}/openai-dark.svg` },
  'perplexity': { light: `${base}/perplexity-light.svg`, dark: `${base}/perplexity-dark.svg` },
  'prism-ml': { light: `${base}/prism-ml-light.png`, dark: `${base}/prism-ml-dark.png` },
  'qwen': { light: `${base}/qwen-light.svg`, dark: `${base}/qwen-dark.svg` },
  'radixark': { light: `${base}/radixark-light.png`, dark: `${base}/radixark-dark.png` },
  'reflection': { light: `${base}/reflection-light.png`, dark: `${base}/reflection-dark.png` },
  'relace': { light: `${base}/relace-light.png`, dark: `${base}/relace-dark.png` },
  'tencent': { light: `${base}/tencent-light.png`, dark: `${base}/tencent-dark.png` },
  'thedrummer': { light: `${base}/thedrummer-light.png`, dark: `${base}/thedrummer-dark.png` },
  'thinkingmachines': { light: `${base}/thinkingmachines-light.png`, dark: `${base}/thinkingmachines-dark.png` },
  'upstage': { light: `${base}/upstage-light.png`, dark: `${base}/upstage-dark.png` },
  'x-ai': { light: `${base}/x-ai-light.svg`, dark: `${base}/x-ai-dark.svg` },
  'xiaomi': { light: `${base}/xiaomi-light.png`, dark: `${base}/xiaomi-dark.png` },
  'z-ai': { light: `${base}/z-ai-light.svg`, dark: `${base}/z-ai-dark.svg` },
};
