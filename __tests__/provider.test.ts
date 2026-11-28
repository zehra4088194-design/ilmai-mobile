import { cleanModelName, formatContext, providerFromModelId, providerName } from '@/utils/provider';

describe('provider helpers', () => {
  it('maps ids and names', () => {
    expect(providerFromModelId('openai/gpt-5')).toBe('openai');
    expect(providerFromModelId('auto')).toBe('');
    expect(providerName('x-ai')).toBe('xAI');
    expect(providerName('some-new-lab')).toBe('Some New Lab');
  });
  it('cleans model names and formats context', () => {
    expect(cleanModelName('OpenAI: GPT-5 (free)')).toBe('GPT-5');
    expect(formatContext(128000)).toBe('128K');
    expect(formatContext(1_000_000)).toBe('1.0M');
  });
});
