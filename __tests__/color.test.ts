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
    expect(buildColors('light').primary).toBe(buildColors('dark').primary);
    expect(buildColors('dark').background).toBe('#0a0a0a');
  });
});
