import { channels, hslToHex } from '@/utils/color';
import { buildColors } from '@/theme/tokens';

describe('color', () => {
  it('converts web HSL tokens to hex', () => {
    expect(hslToHex(0, 0, 100)).toBe('#ffffff');
    expect(hslToHex(0, 0, 4)).toBe('#0a0a0a');
    expect(channels('142 71% 45%')).toBe('#21c45d');
  });
  it('rejects malformed tokens', () => { expect(() => channels('nope')).toThrow(); });
  it('builds both themes with the brand primary', () => {
    const luminance = (hex:string) => { const [r,g,b] = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return 0.2126*r+0.7152*g+0.0722*b; };
    for (const scheme of ['light','dark'] as const) {
      const c=buildColors(scheme), a=luminance(c.primary), b=luminance(c.primaryForeground);
      expect((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)).toBeGreaterThanOrEqual(4.5);
    }
    expect(buildColors('light').primary).toBe('#1b7e50');
    expect(buildColors('dark').primary).toBe('#21c45d');
    expect(buildColors('dark').background).toBe('#0a0a0a');
  });
});
