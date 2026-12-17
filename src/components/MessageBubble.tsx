import { View } from 'react-native';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { LoadingDots } from './LoadingDots';
import { Markdown } from './Markdown';
import { MathMarkdown } from './MathMarkdown';
import { hasMath } from '@/utils/mathHtml';
import { Text } from './Text';

/** User prompt: right-aligned primary bubble. */
export function UserBubble({ text, attachmentNames }: { text: string; attachmentNames?: string[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: colors.primary, borderRadius: radius.xl, borderBottomRightRadius: 6, paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
      {attachmentNames?.length ? <Text variant="caption" color={colors.primaryForeground}>📎 {attachmentNames.join(', ')}</Text> : null}
      <Text color={colors.primaryForeground} selectable>{text}</Text>
    </View>
  );
}

/** Assistant answer: full-width markdown, loading dots until the first token, error text if failed. */
export function AssistantMessage({ content, streaming, error }: { content: string; streaming?: boolean; error?: string | null }) {
  const { colors } = useTheme();
  if (error && !content) return <Text color={colors.danger}>{error}</Text>;
  // Formulas are typeset once the answer is complete; while it streams it stays plain markdown.
  if (streaming && !content) return <LoadingDots />;
  return <View>{!streaming && hasMath(content) ? <MathMarkdown>{content}</MathMarkdown> : <Markdown>{content}</Markdown>}{error ? <Text variant="caption" color={colors.danger}>{error}</Text> : null}</View>;
}
