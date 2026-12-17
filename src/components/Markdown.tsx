import { useMemo, type ReactNode } from 'react';
import { Platform, Text as RNText } from 'react-native';
import MarkdownDisplay from 'react-native-markdown-display';
import { fonts, urduFonts } from '@/theme/tokens';
import { answerFontFamily, useTheme } from '@/theme/ThemeProvider';
import { hasArabicScript } from '@/utils/script';

const CODE_SIZE = { small: 12, medium: 13, large: 15 } as const;
const handwritten = Platform.select({ ios: 'Snell Roundhand', default: 'cursive' });

/** Themed markdown for assistant answers. Honors the account's font, heading and code-size settings. Finished answers with formulas use MathMarkdown instead. */
export function Markdown({ children }: { children: string }) {
  const { colors, appearance } = useTheme();
  const { style, rules } = useMemo(() => {
    const body = answerFontFamily(appearance.font);
    const code = Platform.select({ ios: 'Menlo', default: 'monospace' });
    const codeSize = CODE_SIZE[appearance.codeFontSize];
    const headingColor = appearance.headingColor === 'auto' ? colors.primary : appearance.headingColor;
    const headingFamily = appearance.headingStyle === 'serif' ? answerFontFamily('serif')
      : appearance.headingStyle === 'handwritten' ? handwritten : appearance.font === 'sans' ? fonts.bold : body;
    const h = (size: number, margin: number) => ({ color: appearance.headingStyle === 'minimal' ? colors.foreground : headingColor, fontFamily: appearance.headingStyle === 'minimal' ? fonts.semibold : headingFamily, fontSize: size, marginVertical: margin });
    const codeBlock = { backgroundColor: colors.muted, color: colors.foreground, borderRadius: 12, padding: 12, fontFamily: code, fontSize: codeSize, borderWidth: 0 };
    return {
      style: {
        body: { color: colors.foreground, fontFamily: body, fontSize: 15, lineHeight: 23 },
        heading1: h(22, 8), heading2: h(19, 6), heading3: h(16, 4),
        strong: { fontFamily: appearance.font === 'sans' ? fonts.bold : body, fontWeight: '700' as const },
        link: { color: colors.primary },
        code_inline: { backgroundColor: colors.muted, color: colors.foreground, borderRadius: 6, paddingHorizontal: 5, fontFamily: code, fontSize: codeSize },
        code_block: codeBlock, fence: codeBlock,
        blockquote: { backgroundColor: colors.accent, borderLeftColor: colors.primary, borderLeftWidth: 3, paddingHorizontal: 10, borderRadius: 6 },
        table: { borderColor: colors.border, borderWidth: 1, borderRadius: 8 },
        th: { padding: 6, fontFamily: fonts.semibold },
        td: { padding: 6, borderColor: colors.border },
        hr: { backgroundColor: colors.border },
      },
      rules: {
        // Urdu / Arabic-script runs use Noto Nastaliq with extra line height (matches the web's Urdu rendering).
        text: (node: { key: string; content: string }, _children: ReactNode, _parent: unknown, styles: { text?: object }, inherited: object = {}) => (
          <RNText key={node.key} style={[inherited, styles.text, hasArabicScript(node.content) ? { fontFamily: urduFonts.regular, lineHeight: 40, writingDirection: 'auto' as const } : null]}>{node.content}</RNText>
        ),
      },
    };
  }, [colors, appearance]);
  return <MarkdownDisplay style={style} rules={rules}>{children}</MarkdownDisplay>;
}
