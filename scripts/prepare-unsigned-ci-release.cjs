'use strict';
const fs = require('node:fs');

// Expo's generated native template signs release with a disposable debug
// certificate until EAS configures production signing. Only CI needs an
// unsigned review bundle; never alter the user's source or production signing.
function unsignedReleaseGradle(contents) {
  const pattern = /^([ \t]*release\s*\{\r?\n(?:[ \t]*\/\/[^\r\n]*\r?\n)*)([ \t]*)signingConfig[ \t]+signingConfigs\.debug[ \t]*\r?\n/gm;
  if ([...contents.matchAll(pattern)].length !== 1) {
    throw new Error('Unexpected generated release signing configuration. CI stopped; do not guess or change credentials.');
  }
  return contents.replace(pattern, '$1$2// Unsigned CI review only.\n');
}

if (require.main === module) {
  if (process.env.CI !== 'true') throw new Error('Unsigned review preparation is CI-only.');
  const path = 'app/build.gradle'; // generated file in the CI android workdir
  const contents = fs.readFileSync(path, 'utf8');
  fs.writeFileSync(path, unsignedReleaseGradle(contents));
  console.log('Prepared unsigned CI release while keeping debug build configuration unchanged.');
}
module.exports = { unsignedReleaseGradle };
