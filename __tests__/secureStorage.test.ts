import * as SecureStore from 'expo-secure-store';
import { chunkedSecureStorage } from '@/services/secureStorage';

jest.mock('expo-secure-store', () => {
  const m = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (k: string) => m.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => { m.set(k, v); }),
    deleteItemAsync: jest.fn(async (k: string) => { m.delete(k); }),
  };
});

describe('chunkedSecureStorage', () => {
  it('round-trips values larger than one chunk', async () => {
    const big = 'x'.repeat(5000) + 'é✓';
    await chunkedSecureStorage.setItem('sb-abc-auth-token', big);
    expect((SecureStore.setItemAsync as jest.Mock).mock.calls.every(([, v]) => (v as string).length <= 1800)).toBe(true);
    expect(await chunkedSecureStorage.getItem('sb-abc-auth-token')).toBe(big);
  });
  it('removes every chunk and returns null afterwards', async () => {
    await chunkedSecureStorage.removeItem('sb-abc-auth-token');
    expect(await chunkedSecureStorage.getItem('sb-abc-auth-token')).toBeNull();
  });
  it('treats a missing chunk as signed out', async () => {
    await chunkedSecureStorage.setItem('k', 'y'.repeat(4000));
    await SecureStore.deleteItemAsync('k.1');
    expect(await chunkedSecureStorage.getItem('k')).toBeNull();
  });
});
