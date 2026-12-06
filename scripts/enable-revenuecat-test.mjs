import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const route = join(root, 'src/app/(app)/plans.tsx');
const targetDir = join(root, 'src/features/billing');
const target = join(targetDir, 'RevenueCatTestPanel.tsx');
const template = readFileSync(join(root, 'integrations/revenuecat/RevenueCatTestPanel.tsx.txt'), 'utf8');
let source = readFileSync(route, 'utf8');
const importAnchor = "import { useAuth } from '@/features/auth/AuthProvider';";
const sessionAnchor = 'const { me, refreshMe } = useAuth();';
const renderAnchor = '        <Text variant="heading">Your subscriptions</Text>';
const panelImport = "import { RevenueCatTestPanel, revenueCatTestEnabled } from '@/features/billing/RevenueCatTestPanel';";
if (!source.includes(panelImport)) {
  for (const anchor of [importAnchor, sessionAnchor, renderAnchor]) {
    if (!source.includes(anchor)) throw new Error('Plans screen changed; review the integration before applying: ' + anchor);
  }
  source = source.replace(importAnchor, importAnchor + '\n' + panelImport)
    .replace(sessionAnchor, 'const { me, refreshMe, session } = useAuth();')
    .replace(renderAnchor, '        {revenueCatTestEnabled && session ? <RevenueCatTestPanel key={session.user.id} userId={session.user.id} /> : null}\n' + renderAnchor);
}

// Use Expo's installer to generate a real package-lock, not fabricated registry metadata.
const install = spawnSync('npx', ['expo', 'install', 'react-native-purchases@11.0.0', 'expo-dev-client', '--npm'], {
  cwd: root, stdio: 'inherit', shell: process.platform === 'win32',
});
if (install.error || install.status !== 0) {
  console.error('SDK installation failed; the source integration was not applied. Review npm output.');
  process.exit(1);
}
mkdirSync(targetDir, { recursive: true });
writeFileSync(target, template);
writeFileSync(route, source);
console.log('RevenueCat test panel enabled. Set EXPO_PUBLIC_REVENUECAT_TEST_KEY in .env.local, run npm run typecheck and npm run lint, then rebuild the Android development app. Commit package.json and package-lock.json together after validation.');
