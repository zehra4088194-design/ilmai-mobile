import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { fonts, radius, urduFonts } from '@/theme/tokens';
import { hasArabicScript } from '@/utils/script';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThinkingEffort } from '@/types/api';
import { IconButton } from './IconButton';
import { Text } from './Text';

export type PendingAttachment = { id: string; name: string; uploading?: boolean };
const THINK: (ThinkingEffort | 'auto')[] = ['auto', 'low', 'medium', 'high'];

/** Message input (web Composer): attach, thinking effort, send / stop. */
export function Composer({ value, onChangeText, onSend, onStop, busy, disabled, placeholder = 'Message Ilm AI…', onAttach, attachments = [], onRemoveAttachment, thinking = 'auto', onThinkingChange, canThink, onEnhance, enhancing, onMic, listening }: {
  value: string; onChangeText: (t: string) => void; onSend: () => void; onStop?: () => void; busy?: boolean; disabled?: boolean; placeholder?: string;
  onAttach?: () => void; attachments?: PendingAttachment[]; onRemoveAttachment?: (id: string) => void;
  thinking?: ThinkingEffort | 'auto'; onThinkingChange?: (t: ThinkingEffort | 'auto') => void; canThink?: boolean;
  onEnhance?: () => void; enhancing?: boolean; onMic?: () => void; listening?: boolean;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const canSend = !disabled && !busy && (value.trim().length > 0 || attachments.some((a) => !a.uploading)) && !attachments.some((a) => a.uploading);
  return (
    <View style={{ margin: 10, padding: 8, borderRadius: radius.xxl, borderWidth: 1, borderColor: focused ? colors.primary : colors.border, backgroundColor: colors.card }}>
      {attachments.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 4 }}>
          {attachments.map((a) => (
            <Pressable key={a.id} onPress={() => onRemoveAttachment?.(a.id)} accessibilityLabel={`Remove ${a.name}`}
              style={{ backgroundColor: colors.muted, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text variant="caption">{a.uploading ? '⏳ ' : '📎 '}{a.name} ✕</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.mutedForeground} multiline maxLength={20000}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} editable={!disabled}
        style={{ maxHeight: 140, minHeight: 40, paddingHorizontal: 10, paddingTop: 8, color: colors.foreground, fontFamily: hasArabicScript(value) ? urduFonts.regular : fonts.regular, fontSize: 15, writingDirection: 'auto' }} />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {onAttach ? <IconButton icon="attach" label="Attach file" onPress={onAttach} disabled={busy} /> : null}
        {canThink && onThinkingChange ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Thinking effort" onPress={() => onThinkingChange(THINK[(THINK.indexOf(thinking) + 1) % THINK.length])}
            style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, height: 32, borderRadius: 16, backgroundColor: thinking === 'auto' ? 'transparent' : colors.accent }}>
            <Text variant="caption" color={thinking === 'auto' ? colors.mutedForeground : colors.accentForeground}>Thinking: {thinking}</Text>
          </Pressable>
        ) : null}
        {onEnhance ? <IconButton icon={enhancing ? 'hourglass-outline' : 'color-wand-outline'} label="Enhance prompt" onPress={onEnhance} disabled={busy || enhancing || !value.trim()} /> : null}
        <View style={{ flex: 1 }} />
        {onMic ? <IconButton icon={listening ? 'mic' : 'mic-outline'} label={listening ? 'Stop voice typing' : 'Voice typing'} onPress={onMic} disabled={busy} filled={listening} /> : null}
        {busy ? <IconButton icon="stop" label="Stop" onPress={onStop} filled /> : <IconButton icon="arrow-up" label="Send" onPress={onSend} disabled={!canSend} filled />}
      </View>
    </View>
  );
}
