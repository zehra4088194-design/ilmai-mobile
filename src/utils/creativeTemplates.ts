import type { SiteCreative } from '@/types/api';

export type PromptTemplate = { id: string; label: string; description: string; prompt: string };

export const MAX_STUDIO_PROMPT = 6000;

/** Match the four built-in templates in ilmai.online/src/components/tools/ImageTool.tsx. */
export const IMAGE_TEMPLATES: readonly PromptTemplate[] = [
  { id: 'classroom-illustration', label: 'Classroom illustration', description: 'Friendly educational artwork', prompt: 'Create a clean, friendly educational illustration for a classroom learning resource. Clear subject, simple composition, no text or watermark.' },
  { id: 'science-diagram', label: 'Science concept', description: 'A clear visual explanation', prompt: 'Create a scientifically accurate educational visual. Use a clear central subject, distinct visual parts, and a neat uncluttered composition. Do not add labels or words.' },
  { id: 'storybook', label: 'Storybook scene', description: 'Warm, child-friendly visual', prompt: 'Create a warm, imaginative storybook illustration with expressive characters, balanced composition, gentle lighting and age-appropriate detail.' },
  { id: 'poster-background', label: 'Poster background', description: 'A polished background without wording', prompt: 'Create a polished poster background with a clear focal area, generous empty space for later typography, high contrast and no lettering or watermark.' },
];

export function studioTemplates(kind: 'image_template' | 'video_template', creatives: readonly SiteCreative[]): PromptTemplate[] {
  const builtIn = kind === 'image_template' ? [...IMAGE_TEMPLATES] : [];
  const seen = new Set(builtIn.map((item) => item.id));
  for (const item of creatives) {
    const prompt = item.templatePrompt?.trim();
    if (item.location !== kind || !prompt || prompt.length > MAX_STUDIO_PROMPT || seen.has(item.id)) continue;
    seen.add(item.id);
    builtIn.push({ id: item.id, label: item.title?.trim() || 'Custom template', description: item.altText?.trim() || 'Admin-provided template', prompt });
  }
  return builtIn;
}

/** Image Studio appends a template to the existing prompt; Video Studio replaces it, like the website. */
export function applyStudioTemplate(kind: 'image_template' | 'video_template', current: string, template: string): string | null {
  const prompt = kind === 'image_template' && current.trim() ? current.trim() + '\n\n' + template : template;
  return prompt.length <= MAX_STUDIO_PROMPT ? prompt : null;
}
