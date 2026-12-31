'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { overrideProperties, protectReleaseGradle, appendKeepRules } = require('../plugins/withAndroidStartupSafety');
const { findWorkDatabaseConstructor, verifyStartupArchive } = require('./verify-android-startup.cjs');
const { unsignedReleaseGradle } = require('./prepare-unsigned-ci-release.cjs');

test('prebuild safety plugin is present and overrides duplicate shrink/minify settings', () => {
  const config = JSON.parse(fs.readFileSync('app.json', 'utf8'));
  assert(config.expo.plugins.includes('./plugins/withAndroidStartupSafety'));
  const input = [
    { type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'true' },
    { type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'true' },
    { type: 'property', key: 'android.enableShrinkResourcesInReleaseBuilds', value: 'true' },
    { type: 'property', key: 'hermesEnabled', value: 'true' },
  ];
  assert.deepEqual(overrideProperties(input), [
    { type: 'property', key: 'hermesEnabled', value: 'true' },
    { type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'false' },
    { type: 'property', key: 'android.enableShrinkResourcesInReleaseBuilds', value: 'false' },
  ]);
});

test('release Gradle literals are fail-closed and idempotent', () => {
  const old = 'release {\n            shrinkResources enableShrinkResources.toBoolean()\n            minifyEnabled enableMinifyInReleaseBuilds\n        }';
  const fixed = protectReleaseGradle(old);
  assert.match(fixed, /shrinkResources false/);
  assert.match(fixed, /minifyEnabled false/);
  assert.equal(protectReleaseGradle(fixed), fixed);
  assert.throws(() => protectReleaseGradle('release {}'), /unexpected Gradle release template/);
  assert.throws(() => protectReleaseGradle(old + '\n' + old), /unexpected Gradle release template/);
});

test('CI drops only the generated release debug signer and rejects unknown signing settings', () => {
  const debug = 'debug {\n    signingConfig signingConfigs.debug\n  }';
  const release = 'release {\n    // generated template\n    signingConfig signingConfigs.debug\n    minifyEnabled false\n  }';
  const fixed = unsignedReleaseGradle(debug + '\n' + release);
  assert(fixed.startsWith(debug));
  assert.match(fixed, /release \{[\s\S]*Unsigned CI review only\./);
  assert.equal([...fixed.matchAll(/signingConfig signingConfigs.debug/g)].length, 1);
  assert.throws(() => unsignedReleaseGradle(debug + '\n' + release.replace('signingConfigs.debug', 'signingConfigs.release')), /Unexpected generated/);
  assert.throws(() => unsignedReleaseGradle(debug), /Unexpected generated/);
});

test('targeted reflective constructor rules are preserved and not duplicated', () => {
  const prior = '# existing\n-keep class test.Existing { *; }\n';
  const fixed = appendKeepRules(prior);
  assert(fixed.includes(prior.trim()));
  assert(fixed.includes('-keep class androidx.work.impl.WorkDatabase_Impl { *; }'));
  assert.equal(appendKeepRules(fixed), fixed);
});

// Minimal DEX structural fixture: independent of Android tools or app accounts.
// The real shipped v4 AAB is tested separately against this same guard.
function fakeDex({ ctor = true, publicClass = true, flags = [0x81, 0x80, 0x04], wrongDescriptor = false } = {}) {
  const dex = Buffer.alloc(400);
  dex.write('dex\n035\0', 0, 'ascii');
  dex.writeUInt32LE(dex.length, 32);
  dex.writeUInt32LE(112, 36);
  dex.writeUInt32LE(0x12345678, 40);
  // strings: target descriptor, <init>, V
  const strings = [wrongDescriptor ? 'Ldifferent;' : 'Landroidx/work/impl/WorkDatabase_Impl;', '<init>', 'V'];
  dex.writeUInt32LE(3, 56); dex.writeUInt32LE(112, 60);
  let p = 220;
  strings.forEach((value, i) => {
    dex.writeUInt32LE(p, 112 + 4 * i);
    dex[p++] = value.length;
    p += dex.write(value, p, 'ascii'); dex[p++] = 0;
  });
  dex.writeUInt32LE(2, 64); dex.writeUInt32LE(124, 68);
  dex.writeUInt32LE(0, 124); dex.writeUInt32LE(2, 128);
  dex.writeUInt32LE(1, 72); dex.writeUInt32LE(132, 76);
  dex.writeUInt32LE(1, 136); // return V; param list absent
  dex.writeUInt32LE(1, 88); dex.writeUInt32LE(144, 92);
  dex.writeUInt16LE(0, 144); dex.writeUInt16LE(0, 146); dex.writeUInt32LE(1, 148);
  dex.writeUInt32LE(1, 96); dex.writeUInt32LE(152, 100);
  dex.writeUInt32LE(publicClass ? 0x11 : 0x10, 156); dex.writeUInt32LE(300, 176);
  const classData = [0, 0, ctor ? 1 : 0, 0, ...(ctor ? [0, ...flags, 0xd0, 0x02] : [])];
  Buffer.from(classData).copy(dex, 300);
  return dex;
}
function makeArchive(dex) {
  const name = Buffer.from('base/dex/classes.dex');
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt32LE(dex.length, 18); local.writeUInt32LE(dex.length, 22); local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50);
  central.writeUInt32LE(dex.length, 20); central.writeUInt32LE(dex.length, 24); central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(local.length + name.length + dex.length, 16);
  return Buffer.concat([local, name, dex, central, name, end]);
}

test('Android startup guard finds an executable public no-arg reflective constructor', () => {
  assert.deepEqual(findWorkDatabaseConstructor(fakeDex()), { found: true, usable: true });
  assert.equal(verifyStartupArchive(makeArchive(fakeDex())), 'base/dex/classes.dex');
});
test('Android startup guard rejects absent, private and wrong-class constructors', () => {
  for (const fixture of [fakeDex({ ctor: false }), fakeDex({ publicClass: false }), fakeDex({ flags: [0x80, 0x80, 0x04] }), fakeDex({ wrongDescriptor: true })]) {
    assert.throws(() => verifyStartupArchive(makeArchive(fixture)), /Android startup gate failed/);
  }
  assert.throws(() => verifyStartupArchive(Buffer.alloc(30)), /Cannot read AAB ZIP/);
});
