'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyColdStart } = require('./check-android-cold-start.cjs');

const labels = ['Welcome back', 'Email', 'Password', 'Sign in'];
function result({ pid = '4201\n', activity = 'topResumedActivity=ActivityRecord{a u0 online.ilmai.app/.MainActivity t11}', packageName = 'online.ilmai.app', names = labels, crashes = '' } = {}) {
  const ui = '<hierarchy>' + names.map(name => '<node package="' + packageName + '" text="' + name + '" content-desc="" />').join('') + '</hierarchy>';
  return verifyColdStart({ pid, activity, ui, crashes });
}
test('real app foreground with native sign-in UI and no crash passes', () => {
  assert.equal(result().ok, true);
  assert.equal(result({ activity: 'mResumedActivity: ActivityRecord{a u0 online.ilmai.app/online.ilmai.app.MainActivity t2}' }).ok, true);
});
test('background, dead process, splash and another app cannot pass', () => {
  assert.equal(result({ pid: '' }).ok, false);
  assert.equal(result({ activity: 'mResumedActivity: ActivityRecord{a u0 launcher/.Home t2}' }).ok, false);
  assert.equal(result({ activity: 'mResumedActivity: ActivityRecord{a u0 online.ilmai.app/.MainActivityElse t2}' }).ok, false);
  assert.equal(result({ activity: 'mResumedActivity: ActivityRecord{a u0 another.online.ilmai.app/.MainActivity t2}' }).ok, false);
  assert.equal(result({ names: ['Ilm AI'] }).ok, false);
  assert.equal(result({ packageName: 'com.android.systemui' }).ok, false);
});
test('app crash is fatal even if process later restarts to visible sign-in', () => {
  for (const crashes of [
    'FATAL EXCEPTION: main\nProcess: online.ilmai.app, PID: 4201',
    'Cmdline: online.ilmai.app\nFatal signal 11',
    'Process: online.ilmai.app:worker, PID: 4202',
    'pid: 4201, tid: 4201, name: main >>> online.ilmai.app <<<',
  ]) assert.equal(result({ crashes }).fatal, true);
  assert.equal(result({ crashes: 'Process: online.ilmai.app.unrelated, PID: 99' }).ok, true);
});
