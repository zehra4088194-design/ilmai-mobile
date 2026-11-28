/** Arabic-script detection (Urdu, Arabic, Persian). The web uses `dir="auto"` + Noto Nastaliq for these. */
export const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
export const hasArabicScript = (text: string): boolean => ARABIC_SCRIPT.test(text);

/** Flattens React children made of strings/numbers so the first script can be detected. */
export function childrenText(children: unknown): string {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(childrenText).join('');
  return '';
}
