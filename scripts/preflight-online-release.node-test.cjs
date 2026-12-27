'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { build } = require('../eas.json');
const { ONLINE_ANDROID_PUBLIC_KEY, versionNumber, inspectRemoteVersion, checkRevenueCat, checkEasWorker } = require('./preflight-online-release.cjs');

test('EAS unconfigured and behind states require setting the actual Play floor', () => {
  assert.deepEqual(inspectRemoteVersion('{}', '6'), { needsSet: true, current: null, floor: 6 });
  assert.deepEqual(inspectRemoteVersion('{"versionCode":"1"}', '6'), { needsSet: true, current: 1, floor: 6 });
  assert.deepEqual(inspectRemoteVersion('{"versionCode":"6"}', '6'), { needsSet: false, current: 6, floor: 6 });
  assert.deepEqual(inspectRemoteVersion('{"versionCode":"10"}', '6'), { needsSet: false, current: 10, floor: 6 });
  assert.equal(inspectRemoteVersion('{}', '0').floor, 1);
});

test('wrong platform, malformed JSON, nullable/invalid versions and maximum cannot trigger a build or a counter change', () => {
  for (const raw of ['null', '[]', 'not json', '{"buildNumber":"8"}', '{"versionCode":null}', '{"versionCode":0}', '{"versionCode":"foo"}', '{"versionCode":2100000000}']) {
    assert.throws(() => inspectRemoteVersion(raw, '6'), raw);
  }
  for (const highest of [undefined, '', '-1', '6.5', '6e1', '2100000000']) {
    assert.throws(() => inspectRemoteVersion('{"versionCode":10}', highest), String(highest));
  }
  assert.equal(versionNumber(false), null);
  assert.equal(versionNumber('0006'), 6);
});

test('Online RC preflight refuses missing, fake-store, wrong app and secret keys', () => {
  for (const key of ['', 'test_example', 'sk_unusable', 'appl_example', 'goog_', 'goog_OtherApp']) {
    assert.throws(() => checkRevenueCat({EXPO_PUBLIC_REVENUECAT_ANDROID_KEY:key}));
  }
  assert.doesNotThrow(() => checkRevenueCat({EXPO_PUBLIC_REVENUECAT_ANDROID_KEY:ONLINE_ANDROID_PUBLIC_KEY}));
  assert.equal(build.production.environment, 'production');
  assert.equal(build.production.env.EXPO_PUBLIC_BILLING_MODE, 'play');
  assert.doesNotThrow(() => checkRevenueCat(build.production.env));
  assert.equal(build.development.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY, undefined);
  assert.equal(build.preview.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY, undefined);
});

test('EAS production worker verifies exact project, Android Play billing and SDK key; CI/debug unaffected', () => {
  assert.equal(checkEasWorker({}), false);
  assert.equal(checkEasWorker({EAS_BUILD:'true',EAS_BUILD_PROFILE:'preview',EAS_BUILD_PLATFORM:'android'}), false);
  const env = {EAS_BUILD:'true',EAS_BUILD_PROFILE:'production',EAS_BUILD_PLATFORM:'android',
    EAS_BUILD_PROJECT_ID:'e2a85347-3e1d-4437-8087-675bf6eefa9f',
    EXPO_PUBLIC_BILLING_MODE:'play',EXPO_PUBLIC_REVENUECAT_ANDROID_KEY:ONLINE_ANDROID_PUBLIC_KEY};
  assert.equal(checkEasWorker(env), true);
  for (const patch of [{EAS_BUILD_PROJECT_ID:'wrong'}, {EXPO_PUBLIC_BILLING_MODE:'direct'}, {EXPO_PUBLIC_REVENUECAT_ANDROID_KEY:''}]) {
    assert.throws(() => checkEasWorker({...env, ...patch}));
  }
});
