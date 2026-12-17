import { completeAuthRedirect } from '@/features/auth/authRedirect';
import { supabase } from '@/services/supabase';

jest.mock('@/services/supabase', () => ({
  supabase: { auth: { exchangeCodeForSession: jest.fn(), setSession: jest.fn() } },
}));

const exchange = jest.mocked(supabase.auth.exchangeCodeForSession);
const setSession = jest.mocked(supabase.auth.setSession);

beforeEach(() => jest.clearAllMocks());

test('duplicate browser and route callbacks share one exchange', async () => {
  const session = { user: { id: 'test-user' } };
  exchange.mockResolvedValue({ data: { session }, error: null } as Awaited<ReturnType<typeof exchange>>);
  const url = 'ilmai://auth/callback?code=example';
  const result = await Promise.all([completeAuthRedirect(url), completeAuthRedirect(url)]);
  expect(exchange).toHaveBeenCalledTimes(1);
  expect(result).toEqual([session, session]);
});

test('implicit recovery fragment is accepted by Supabase', async () => {
  setSession.mockResolvedValue({ data: { session: null, user: null }, error: null } as Awaited<ReturnType<typeof setSession>>);
  await completeAuthRedirect('ilmai://auth/reset-password#access_token=test-access&refresh_token=test-refresh&type=recovery');
  expect(setSession).toHaveBeenCalledWith({ access_token: 'test-access', refresh_token: 'test-refresh' });
});

test('incomplete callback cannot create a session', async () => {
  expect(await completeAuthRedirect('ilmai://auth/callback')).toBeNull();
  expect(exchange).not.toHaveBeenCalled();
  expect(setSession).not.toHaveBeenCalled();
});
