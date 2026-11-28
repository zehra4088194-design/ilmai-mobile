import { useMemo } from 'react';
import MarkdownDisplay from 'react-native-markdown-display';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Themed markdown for assistant answers. NOTE: KaTeX math is not rendered natively yet (see docs/HANDOFF.md). */
export function Markdown({ children }: { children: string }) {
  const { colors } = useTheme();
  const style = useMemo(() => ({
    body: { color: colors.foreground, fontFamily: fonts.regular, fontSize: 15, lineHeight: 23 },
    heading1: { color: colors.primary, fontFamily: fonts.bold, fontSize: 22, marginVertical: 8 },
    heading2: { color: colors.primary, fontFamily: fonts.bold, fontSize: 19, marginVertical: 6 },
    heading3: { color: colors.primary, fontFamily: fonts.semibold, fontSize: 16, marginVertical: 4 },
    strong: { fontFamily: fonts.bold },
    link: { color: colors.primary },
    code_inline: { backgroundColor: colors.muted, color: colors.foreground, borderRadius: 6, paddingHorizontal: 5, fontFamily: 'monospace' },
    code_block: { backgroundColor: colors.muted, color: colors.foreground, borderRadius: 12, padding: 12, fontFamily: 'monospace', fontSize: 13, borderWidth: 0 },
    fence: { backgroundColor: colors.muted, color: colors.foreground, borderRadius: 12, padding: 12, fontFamily: 'monospace', fontSize: 13, borderWidth: 0 },
    blockquote: { backgroundColor: colors.accent, borderLeftColor: colors.primary, borderLeftWidth: 3, paddingHorizontal: 10, borderRadius: 6 },
    table: { borderColor: colors.border, borderWidth: 1, borderRadius: 8 },
    th: { padding: 6, fontFamily: fonts.semibold },
    td: { padding: 6, borderColor: colors.border },
    hr: { backgroundColor: colors.border },
  }), [colors]);
  return <MarkdownDisplay style={style}>{children}</MarkdownDisplay>;
}
