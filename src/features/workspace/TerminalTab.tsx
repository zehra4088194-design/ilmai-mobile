import { useRef, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Button, ErrorBanner, Text } from '@/components';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { useStore } from './store';
import type { TerminalSession } from './sessions';
import { bufferText, type TermLine } from './workspaceLogic';
import { MONO } from './ui';

export function TerminalTab({ term, ready }: { term: TerminalSession; ready: boolean }) {
  const { colors } = useTheme();
  const s = useStore(term);
  const [cmd, setCmd] = useState('');
  const [bg, setBg] = useState(false);
  const list = useRef<FlatList<TermLine>>(null);
  const data = s.buffer.partial ? [...s.buffer.lines, { id: -1, kind: s.buffer.partial.kind, text: s.buffer.partial.text }] : s.buffer.lines;
  const color = { out: colors.foreground, err: colors.danger, in: colors.primary, sys: colors.mutedForeground };
  const submit = () => {
    const c = cmd.trim(); if (!c || !ready) return;
    setCmd('');
    if (s.running) void term.sendInput(c); else void term.run(c, bg);
  };
  return (
    <View style={{ flex: 1, padding: 10, gap: 8 }}>
      <Text variant="caption" muted>Streamed command runner — not an interactive terminal (no PTY). Each command runs in a fresh shell, so <Text variant="caption" style={MONO}>cd</Text> does not persist; set the working folder below.</Text>
      <FlatList ref={list} data={data} keyExtractor={(l) => String(l.id)} initialNumToRender={40} windowSize={9} removeClippedSubviews
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card }} contentContainerStyle={{ padding: 10 }}
        ListEmptyComponent={<Text style={MONO} muted>{ready ? 'Run a command, e.g. node -v or ls -la' : 'Waiting for the workspace…'}</Text>}
        renderItem={({ item }) => <Text style={MONO} color={color[item.kind]} selectable>{item.text || ' '}</Text>} />
      {s.error ? <ErrorBanner message={s.error} /> : null}
      {s.background.length ? (
        <View style={{ gap: 6 }}>
          {s.background.map((p) => (
            <View key={p.pid} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: colors.card }}>
              <Text variant="caption" style={{ flex: 1 }} numberOfLines={1}>pid {p.pid} · {p.command}</Text>
              <Pressable onPress={() => void term.interrupt(p.pid)} hitSlop={8}><Text variant="label" color={colors.primary}>Ctrl+C</Text></Pressable>
              <Pressable onPress={() => void term.kill(p.pid)} hitSlop={8}><Text variant="label" color={colors.danger}>Kill</Text></Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text variant="caption" muted>Folder</Text>
        <TextInput value={s.cwd} onChangeText={(v) => term.setCwd(v.trim() || '.')} editable={!s.running} autoCapitalize="none" autoCorrect={false} spellCheck={false}
          style={[MONO, { flex: 1, height: 34, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 8, color: colors.foreground, backgroundColor: colors.card }]} accessibilityLabel="Working folder" />
        <Pressable onPress={() => setBg((v) => !v)} disabled={s.running} accessibilityRole="switch" accessibilityState={{ checked: bg }}
          style={{ paddingHorizontal: 10, height: 34, borderRadius: 17, justifyContent: 'center', borderWidth: 1, borderColor: bg ? colors.primary : colors.border, backgroundColor: bg ? colors.accent : colors.card }}>
          <Text variant="caption" color={bg ? colors.accentForeground : colors.mutedForeground}>Background</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <TextInput value={cmd} onChangeText={setCmd} editable={ready} placeholder={s.running ? 'Send input to the running process' : 'Command'} placeholderTextColor={colors.mutedForeground}
          autoCapitalize="none" autoCorrect={false} spellCheck={false} onSubmitEditing={submit} returnKeyType="send" accessibilityLabel="Command"
          style={[MONO, { flex: 1, minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: 12, color: colors.foreground, backgroundColor: colors.card, fontSize: 14 }]} />
        <Button title={s.running ? 'Send' : 'Run'} onPress={submit} disabled={!ready || !cmd.trim()} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button title="Ctrl+C" variant="outline" disabled={!s.running} onPress={() => void term.interrupt()} style={{ minHeight: 36 }} />
        <Button title="Cancel" variant="outline" disabled={!s.running} onPress={() => term.cancel()} style={{ minHeight: 36 }} />
        <Button title="Kill" variant="danger" disabled={!s.running} onPress={() => void term.kill()} style={{ minHeight: 36 }} />
        <Button title="Copy" variant="ghost" disabled={!data.length} onPress={() => void Clipboard.setStringAsync(bufferText(s.buffer))} style={{ minHeight: 36 }} />
        <Button title="Clear" variant="ghost" disabled={!data.length || s.running} onPress={() => term.clear()} style={{ minHeight: 36 }} />
      </View>
    </View>
  );
}
