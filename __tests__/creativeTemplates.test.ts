import { applyStudioTemplate, IMAGE_TEMPLATES, studioTemplates } from '@/utils/creativeTemplates';
import type { SiteCreative } from '@/types/api';

const creative: SiteCreative = { id: 'admin-1', title: 'Admin image', altText: 'A description', location: 'image_template', templatePrompt: 'Make an educational image.', mime: 'image/png', url: 'https://example.com/image.png' };

describe('native studio prompt templates', () => {
  it('matches the website built-ins and appends valid admin templates once', () => {
    const items = studioTemplates('image_template', [creative, creative, { ...creative, id: 'wrong', location: 'video_template' }, { ...creative, id: 'blank', templatePrompt: ' ' }]);
    expect(items.slice(0, 4)).toEqual(IMAGE_TEMPLATES);
    expect(items.map((item) => item.id)).toEqual([...IMAGE_TEMPLATES.map((item) => item.id), 'admin-1']);
  });
  it('uses only admin-provided video templates and handles nullable metadata', () => {
    expect(studioTemplates('video_template', [{ ...creative, location: 'video_template', title: null, altText: null }])).toEqual([{ id: 'admin-1', label: 'Custom template', description: 'Admin-provided template', prompt: 'Make an educational image.' }]);
    expect(studioTemplates('video_template', [creative])).toEqual([]);
  });
  it('appends image prompts and replaces video prompts as on the website', () => {
    expect(applyStudioTemplate('image_template', ' My idea ', 'Template')).toBe('My idea\n\nTemplate');
    expect(applyStudioTemplate('image_template', ' ', 'Template')).toBe('Template');
    expect(applyStudioTemplate('video_template', 'Old idea', 'Template')).toBe('Template');
    expect(applyStudioTemplate('image_template', 'x'.repeat(5999), 'Template')).toBeNull();
  });
});
