import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { Me } from '@/types/api';
import { AD_MAX_AGE_MS, isAdEligible } from '../ads/adPolicy';
import { createAccountRefresh } from './accountRefresh';

const a = '11111111-1111-4111-8111-111111111111';
const b = '22222222-2222-4222-8222-222222222222';
function free(id = a): Me {
  return { id, email: null, name: 'Example', credits: 41, preferredModel: null,
    plan: 'free', isAdmin: false, adEligible: true, adVerifiedAt: Date.now() };
}
function setup() {
  let me: Me | null = null;
  const load = jest.fn<() => Promise<Me>>().mockImplementation(async () => free());
  const account = createAccountRefresh(load, update => { me = update(me); });
  account.bind(a);
  account.foreground(true);
  return { account, load, read: () => me, eligible: () => isAdEligible(me, a) };
}

describe('account refresh and ad permission', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

  test('a failed refresh after upgrade keeps display only, then honors the paid response', async () => {
    const { account, load, read, eligible } = setup();
    await account.refresh(a);
    expect(eligible()).toBe(true);
    load.mockRejectedValueOnce(new Error('offline'));
    await account.refresh(a);
    expect(eligible()).toBe(false);
    expect(read()).toMatchObject({ id: a, name: 'Example', credits: 41, adEligible: false, adVerifiedAt: null });
    load.mockResolvedValueOnce({ ...free(), plan: 'pro' });
    await account.refresh(a);
    expect(read()?.plan).toBe('pro');
    expect(eligible()).toBe(false);
  });

  test('switching accounts drops the snapshot and ignores late responses, including A to B to A', async () => {
    const { account, load, read, eligible } = setup();
    await account.refresh(a);
    let finish!: (value: Me) => void;
    load.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const old = account.refresh(a);
    account.bind(b);
    expect(read()).toBeNull();
    load.mockResolvedValueOnce(free(b));
    await account.refresh(b);
    expect(isAdEligible(read(), b)).toBe(true);
    account.bind(a);
    load.mockResolvedValueOnce({ ...free(), plan: 'elite', adEligible: false });
    await account.refresh(a);
    finish(free());
    await old;
    expect(read()?.plan).toBe('elite');
    expect(eligible()).toBe(false);
    account.bind(undefined);
    expect(read()).toBeNull();
  });

  test('a restore on the other app revokes eligibility even before the displayed tier changes', async () => {
    const { account, load, eligible, read } = setup();
    await account.refresh(a);
    expect(eligible()).toBe(true);
    account.foreground(false);
    expect(eligible()).toBe(false);
    account.foreground(true);
    load.mockResolvedValueOnce({ ...free(), adEligible: false, adVerifiedAt: null });
    await account.refresh(a);
    expect(read()?.plan).toBe('free');
    expect(eligible()).toBe(false);
  });

  test('wrong UUID and old servers cannot keep a previous permission', async () => {
    const { account, load, read, eligible } = setup();
    for (const response of [free(b), { ...free(), adEligible: undefined }, { ...free(), adVerifiedAt: Date.now() - AD_MAX_AGE_MS }]) {
      await account.refresh(a);
      expect(eligible()).toBe(true);
      load.mockResolvedValueOnce(response);
      await account.refresh(a);
      expect(read()?.id).toBe(a);
      expect(eligible()).toBe(false);
    }
  });

  test('coalesces polls and expires a banner even with a hung refresh', async () => {
    const { account, load, read } = setup();
    await account.refresh(a);
    jest.advanceTimersByTime(5000);
    load.mockImplementationOnce(() => new Promise<Me>(() => {}));
    void account.refresh(a);
    void account.refresh(a);
    expect(load).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(AD_MAX_AGE_MS - 5000);
    expect(read()).toMatchObject({ adEligible: false, credits: 41 });
  });

  test('a backgrounded request cannot reinstate permission on resume', async () => {
    const { account, read } = setup();
    await account.refresh(a);
    const pending = account.refresh(a);
    account.foreground(false);
    account.foreground(true);
    await pending;
    expect(read()?.adEligible).toBe(false);
    await account.refresh(a);
    expect(read()?.adEligible).toBe(true);
  });
});
