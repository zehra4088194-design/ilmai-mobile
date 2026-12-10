import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('src/config/env.ts', 'utf8');
const url = 'https://bvbipddsowwivuynuuuu.supabase.co';
const key = 'sb_publishable_G9iGDu8ANBo5IIvRnbCXKA_L8HX6AeN';
const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
assert.ok(source.includes(url), 'Default auth URL must use the shared project');
assert.ok(source.includes(key), 'Default key must match the shared project');
assert.ok(!source.includes('prtnydbdvenckavliwwr'), 'Legacy project must not be a default');
for (const name of ['development', 'preview', 'production']) {
  const env = eas.build[name].env;
  assert.equal(env.EXPO_PUBLIC_SUPABASE_URL, url, name + ': shared project URL');
  assert.equal(env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, key, name + ': shared publishable key');
  assert.equal(env.EXPO_PUBLIC_API_BASE_URL, 'https://ilmai.online', name + ': existing authenticated AI API');
  assert.notEqual(env.EXPO_PUBLIC_ADMOB_LIVE_ADS, 'true', name + ': production ads remain disabled');
}
console.log('Shared project defaults and EAS profiles verified.');
