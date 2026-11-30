import { Platform, TextInput, View } from 'react-native';
import { Button, EmptyState, ErrorBanner, Text } from '@/components';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { useStore } from './store';
import type { EditorSession } from './sessions';
import { fmtBytes } from './workspaceLogic';
import { MONO } from './ui';

export function EditorTab({ editor, onBrowse }: { editor: EditorSession; onBrowse: () => void }) {
  const { colors } = useTheme();
  const s = useStore(editor);
  if (!s.path) return <EmptyState icon="code-slash-outline" title="No file open" message="Pick a file in the Files tab to edit it." actionLabel="Browse files" onAction={onBrowse} />;
  const dirty = editor.dirty;
  const readOnly = editor.readOnly;
  const lines = s.text.length ? s.text.split('\n').length : 0;
  return (
    <View style={{ flex: 1, padding: 10, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text variant="label" numberOfLines={1} style={MONO}>{s.path}{dirty ? ' •' : ''}</Text>
          <Text variant="caption" muted>
            {s.file ? fmtBytes(s.file.size) : ''}{s.file ? ` · ${lines} lines` : ''}{readOnly && s.file ? ` · read-only (${s.file.binary ? 'binary' : 'too large to edit here'})` : ''}{s.saving ? ' · saving…' : dirty ? ' · unsaved changes' : s.savedAt ? ' · saved to workspace' : ''}
          </Text>
        </View>
        <Button title="Reload" variant="outline" onPress={() => void editor.reload()} disabled={s.loading || s.saving} style={{ minHeight: 38 }} />
        <Button title="Save" onPress={() => void editor.save()} disabled={!dirty || readOnly} loading={s.saving} style={{ minHeight: 38 }} />
      </View>
      {s.error ? <ErrorBanner message={s.error} onRetry={s.conflict ? () => void editor.reload() : undefined} /> : null}
      {s.conflict ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Reload latest (discard mine)" variant="outline" onPress={() => void editor.reload()} style={{ minHeight: 36, flex: 1 }} />
          <Button title="Overwrite" variant="danger" onPress={() => void editor.save(true)} style={{ minHeight: 36 }} />
        </View>
      ) : null}
      {s.loading ? <Text muted>Opening file…</Text> : (
        <TextInput value={s.text} onChangeText={(t) => editor.edit(t)} editable={!readOnly} multiline scrollEnabled textAlignVertical="top" autoCapitalize="none" autoCorrect={false} spellCheck={false}
          autoComplete="off" importantForAutofill="no" keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'} accessibilityLabel={`Editing ${s.path}`}
          style={[MONO, { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: 10, color: colors.foreground, backgroundColor: colors.card, fontSize: 13, lineHeight: 19, writingDirection: 'ltr' }]} />
      )}
    </View>
  );
}
