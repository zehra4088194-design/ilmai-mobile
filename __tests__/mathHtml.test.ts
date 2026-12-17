import { extractMath, hasMath, mathDocument, renderMathBody } from '@/utils/mathHtml';

const theme = { text: '#000', link: '#0a0', heading: '#0a0', muted: '#eee', border: '#ccc' };

describe('math rendering', () => {
  it('finds every delimiter style', () => {
    const { formulas } = extractMath('a $x^2$ b \\(y_1\\) c\n$$\\frac{a}{b}$$\n\\[\\sqrt{2}\\]');
    expect(formulas).toEqual([
      { tex: 'x^2', display: false }, { tex: 'y_1', display: false },
      { tex: '\\frac{a}{b}', display: true }, { tex: '\\sqrt{2}', display: true },
    ]);
  });
  it('leaves money, code and plain text alone', () => {
    for (const s of ['It costs $5 and $10 today', 'Run `echo $PATH$HOME`', '```sh\necho $a$\n```', 'No formulas here']) expect(hasMath(s)).toBe(false);
  });
  it('typesets formulas without markdown eating underscores', () => {
    const html = renderMathBody('**Sum** $a_1 + a_2$');
    expect(html).toContain('<strong>Sum</strong>');
    expect(html).toContain('class="katex"');
    expect(html).not.toContain('<em>');
  });
  it('does not let answer text inject markup or scripts', () => {
    const html = mathDocument('<script>alert(1)</script> [x](javascript:alert(1)) $\\href{javascript:alert(1)}{y}$', theme);
    expect(html).not.toContain('<script');
    expect(html).not.toMatch(/href="javascript/i);
  });
});
