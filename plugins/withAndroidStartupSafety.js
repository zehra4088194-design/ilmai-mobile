'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { withGradleProperties, withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

// Expo SDK 58's Android template enables R8 for releases. In the shipped
// version 4 the reflective Room WorkDatabase_Impl constructor was removed,
// crashing AndroidX Startup before React Native could render any screen.
const PROPERTIES = new Set([
  'android.enableMinifyInReleaseBuilds',
  'android.enableShrinkResourcesInReleaseBuilds',
]);
const RULE_MARKER = '# ilmAI Android startup: preserve reflected Room constructors';
const KEEP_RULES = `
${RULE_MARKER}
-keep class androidx.work.impl.WorkDatabase { *; }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class ** extends androidx.room.RoomDatabase { public <init>(); }
`;

function overrideProperties(items) {
  return [...items.filter(item => item.type !== 'property' || !PROPERTIES.has(item.key)),
    ...Array.from(PROPERTIES, key => ({ type: 'property', key, value: 'false' }))];
}

function protectReleaseGradle(contents) {
  // Explicit literals in the release block also protect against a project
  // property/environment override at build time. Refuse changed templates.
  const minify = /^(\s*minifyEnabled\s+)(?:enableMinifyInReleaseBuilds|false)\s*$/gm;
  const shrink = /^(\s*shrinkResources\s+)(?:enableShrinkResources\.toBoolean\(\)|false)\s*$/gm;
  for (const [label, pattern] of [['minifyEnabled', minify], ['shrinkResources', shrink]]) {
    if ([...contents.matchAll(pattern)].length !== 1) {
      throw new Error('Android startup safety: unexpected Gradle release template (' + label + '). Review before building.');
    }
  }
  return contents.replace(minify, '$1false').replace(shrink, '$1false');
}

function appendKeepRules(contents) {
  if (contents.includes(RULE_MARKER)) return contents;
  return contents.trimEnd() + '\n' + KEEP_RULES;
}

function withAndroidStartupSafety(config) {
  config = withGradleProperties(config, cfg => {
    cfg.modResults = overrideProperties(cfg.modResults);
    return cfg;
  });
  config = withAppBuildGradle(config, cfg => {
    if (cfg.modResults.language !== 'groovy') throw new Error('Android startup safety requires a reviewed Groovy Gradle template.');
    cfg.modResults.contents = protectReleaseGradle(cfg.modResults.contents);
    return cfg;
  });
  return withDangerousMod(config, ['android', async cfg => {
    const rules = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
    const contents = await fs.readFile(rules, 'utf8');
    await fs.writeFile(rules, appendKeepRules(contents));
    return cfg;
  }]);
}

module.exports = withAndroidStartupSafety;
module.exports.overrideProperties = overrideProperties;
module.exports.protectReleaseGradle = protectReleaseGradle;
module.exports.appendKeepRules = appendKeepRules;
