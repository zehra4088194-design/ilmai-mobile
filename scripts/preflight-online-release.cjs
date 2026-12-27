'use strict';

// Local/CI release guards. Deliberately no network calls or credentials in output.
const fs = require('node:fs');
const MAX_PLAY_VERSION = 2100000000;
// Public SDK key of RevenueCat app online.ilmai.app, verified on the shared ilm AI project.
// This is client public configuration, not a RevenueCat REST API or server key.
const ONLINE_ANDROID_PUBLIC_KEY = 'goog_KOlQoaWZosMSJCUbhDxOnkfJtMQ';

function versionNumber(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') ||
      !/^\d+$/.test(String(value))) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 && n <= MAX_PLAY_VERSION ? n : null;
}

function inspectRemoteVersion(raw, highestUploaded) {
  const highest = versionNumber(highestUploaded);
  if (highest === null || highest >= MAX_PLAY_VERSION) throw new Error('Invalid highest uploaded Play versionCode.');
  let result;
  try { result = JSON.parse(raw.replace(/^\uFEFF/, '').trim()); }
  catch { throw new Error('Cannot parse EAS remote version JSON. Check the Expo account/network before retrying.'); }
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error('Unexpected EAS version response.');
  // EAS officially returns {} for an uninitialized remote counter.
  if (!Object.hasOwn(result, 'versionCode')) {
    if (Object.keys(result).length !== 0) throw new Error('Unexpected EAS Android version response.');
    return { needsSet: true, current: null, floor: Math.max(1, highest) };
  }
  const current = versionNumber(result.versionCode);
  if (current === null || current < 1) throw new Error('EAS reported an invalid Android versionCode.');
  if (current >= MAX_PLAY_VERSION) throw new Error('EAS versionCode is already at the Play maximum; stop.');
  return { needsSet: current < highest, current, floor: Math.max(1, highest) };
}

function checkRevenueCat(env) {
  const key = String(env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || '').trim();
  if (key !== ONLINE_ANDROID_PUBLIC_KEY) throw new Error('Online Android public RevenueCat SDK key is missing or does not match the verified Online app. Restore the production profile key; remove conflicting EAS overrides. Never use a test, private, or Study app key.');
}

function checkEasWorker(env) {
  // This is also run by EAS before install: direct CLI builds cannot silently skip billing preflight.
  if (env.EAS_BUILD !== 'true' || env.EAS_BUILD_PROFILE !== 'production' || env.EAS_BUILD_PLATFORM !== 'android') return false;
  if (env.EAS_BUILD_PROJECT_ID !== 'e2a85347-3e1d-4437-8087-675bf6eefa9f') throw new Error('Unexpected Online EAS project ID.');
  if (env.EXPO_PUBLIC_BILLING_MODE !== 'play') throw new Error('Production Android must use Google Play billing mode.');
  checkRevenueCat(env);
  return true;
}

function main(args, env = process.env) {
  try {
    switch (args[0]) {
      case 'version': {
        if (!env.VERSION_JSON) throw new Error('Remote version file not supplied.');
        const v = inspectRemoteVersion(fs.readFileSync(env.VERSION_JSON, 'utf8'), env.PLAY_LATEST);
        if (v.needsSet) {
          console.log('EAS remote versionCode ' + (v.current ?? '(not configured)') + '; set it to at least ' + v.floor + ', without reducing a higher existing value.');
          return 2;
        }
        console.log('Verified EAS remote versionCode ' + v.current + '; next production build auto-increments above Play ' + Number(env.PLAY_LATEST) + '.');
        return 0;
      }
      case 'revenuecat':
        const profile = JSON.parse(fs.readFileSync('eas.json', 'utf8')).build?.production;
        if (profile?.environment !== 'production' || profile?.env?.EXPO_PUBLIC_BILLING_MODE !== 'play') throw new Error('Production profile must use the production environment and Play billing.');
        checkRevenueCat(profile.env);
        console.log('Verified Online Android public SDK key and Play mode in EAS production profile. Live checkout still requires verified server/store catalog.');
        return 0;
      case 'worker':
        if (checkEasWorker(env)) console.log('EAS Online Android production release prerequisites passed.');
        return 0;
      default:
        throw new Error('Unknown Online release preflight mode.');
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Online release preflight failed.');
    return 1;
  }
}

module.exports = { ONLINE_ANDROID_PUBLIC_KEY, versionNumber, inspectRemoteVersion, checkRevenueCat, checkEasWorker };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
