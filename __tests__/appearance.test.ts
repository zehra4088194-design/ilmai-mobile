import { buildThemeColors, DEFAULT_APPEARANCE, hexToChannels, isNeutralAppearance, normalizeAppearance, readableOn } from '@/theme/appearance';

describe('appearance', () => {
  it('defaults to the website neutral black/white theme', () => {
    expect(isNeutralAppearance(DEFAULT_APPEARANCE)).toBe(true);
    expect(buildThemeColors('light', DEFAULT_APPEARANCE)).toMatchObject({ primary: '#171717', background: '#ffffff' });
    expect(buildThemeColors('dark', DEFAULT_APPEARANCE).primary).toBe('#f5f5f5');
  });
  it('normalizes junk from the server', () => {
    expect(normalizeAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    const n = normalizeAppearance({ family: 'nope', mode: 'dark', accent: 'red', font: 'serif', loader: 'wave', codeFontSize: 'huge', headingColor: '#ff0000' });
    expect(n).toMatchObject({ family: 'classic', mode: 'dark', accent: 'neutral', font: 'serif', loader: 'wave', codeFontSize: 'medium', headingColor: '#ff0000' });
  });
  it('applies family surfaces and a custom accent with readable text', () => {
    const c = buildThemeColors('dark', { ...DEFAULT_APPEARANCE, family: 'violet', accent: '#a78bfa' });
    expect(c.primary).toMatch(/^#[0-9a-f]{6}$/);
    expect(c.background).not.toBe('#0a0a0a');
    expect(c.primaryForeground).toBe(readableOn(c.primary));
  });
  it('monochrome uses grey primaries', () => {
    expect(buildThemeColors('dark', { ...DEFAULT_APPEARANCE, accent: '#a1a1aa', monochrome: true }).primary).toBe('#9e9e9e');
  });
  it('converts hex to HSL channels', () => { expect(hexToChannels('#ffffff')).toBe('0 0% 100%'); expect(hexToChannels('bad')).toBe('142 71% 45%'); });
});
