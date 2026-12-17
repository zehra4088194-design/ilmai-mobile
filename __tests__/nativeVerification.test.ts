import { makeVerificationRequest, parseVerificationMessage } from '@/features/auth/nativeVerificationProtocol';

const nonce = '11111111-1111-4111-8111-111111111111';
const request = makeVerificationRequest('https://ilmai.online', 'login', 'email', nonce);
const base = { type: 'ilmai-native-verification', nonce, action: 'login', flow: 'email', status: 'token', token: 'test-challenge-token' };

test('accepts a token only from the bound website challenge page', () => {
  expect(parseVerificationMessage(request, request.url, JSON.stringify(base))).toEqual({ ok: true, token: 'test-challenge-token' });
  expect(parseVerificationMessage(request, request.url.replace('ilmai.online','example.com'), JSON.stringify(base))).toBeNull();
  expect(parseVerificationMessage(request, request.url, JSON.stringify({ ...base, nonce: 'different' }))).toBeNull();
  expect(parseVerificationMessage(request, request.url, JSON.stringify({ ...base, action: 'signup' }))).toBeNull();
});

test('rejects invalid and oversized security tokens', () => {
  expect(parseVerificationMessage(request, request.url, JSON.stringify({ ...base, token: '' }))).toBeNull();
  expect(parseVerificationMessage(request, request.url, JSON.stringify({ ...base, token: 'x'.repeat(2049) }))).toBeNull();
  expect(() => makeVerificationRequest('http://ilmai.online', 'login','email',nonce)).toThrow();
});

test('Google requires server verification, not an unverified token', () => {
  const google = makeVerificationRequest('https://ilmai.online', 'login', 'google', nonce);
  expect(parseVerificationMessage(google, google.url, JSON.stringify({ ...base, flow: 'google' }))).toBeNull();
  expect(parseVerificationMessage(google, google.url, JSON.stringify({ ...base, flow: 'google', status: 'verified' }))).toEqual({ ok: true });
});
