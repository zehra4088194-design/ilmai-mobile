'use strict';
const fs = require('node:fs');
const PACKAGE = 'online.ilmai.app';

function verifyColdStart({ pid, activity, ui, crashes }) {
  if (/\b(?:Process|Cmdline): online\.ilmai\.app(?::[^,\s]+)?(?:,|\s|$)|>>>\s*online\.ilmai\.app\s*<<</m.test(crashes)) {
    return { ok: false, fatal: true, reason: 'Android crash buffer contains an app crash' };
  }
  if (!/^\d+(?:\s+\d+)*$/.test(pid.trim())) return { ok: false, reason: 'App process is not alive' };
  if (!/\b(?:topResumedActivity|mResumedActivity|ResumedActivity)\s*[:=][^\n]*[\s{]online\.ilmai\.app\/(?:\.MainActivity|online\.ilmai\.app\.MainActivity)(?:\s|\}|$)/m.test(activity)) {
    return { ok: false, reason: 'Ilm AI MainActivity is not resumed in foreground' };
  }
  // A process or splash screen alone cannot prove React Native has rendered.
  // Each expected label must be present on a node belonging to our app.
  const nodes = ui.match(/<node\b[^>]*>/g) || [];
  const own = nodes.filter(node => node.includes('package="' + PACKAGE + '"'));
  const hasLabel = label => own.some(node => node.includes('text="' + label + '"') || node.includes('content-desc="' + label + '"'));
  if (!['Welcome back', 'Email', 'Password', 'Sign in'].every(hasLabel)) return { ok: false, reason: 'Native sign-in screen did not render' };
  return { ok: true };
}
if (require.main === module) {
  const [pidPath, activityPath, uiPath, crashPath] = process.argv.slice(2);
  try {
    const result = verifyColdStart({
      pid: fs.readFileSync(pidPath, 'utf8'), activity: fs.readFileSync(activityPath, 'utf8'),
      ui: fs.readFileSync(uiPath, 'utf8'), crashes: fs.readFileSync(crashPath, 'utf8'),
    });
    if (result.ok) console.log('VERIFIED: app alive, resumed native MainActivity, sign-in UI visible, no app crash.');
    else { console.log(result.reason); process.exitCode = result.fatal ? 2 : 1; }
  } catch (error) { console.error(error.message); process.exitCode = 2; }
}
module.exports = { verifyColdStart };
