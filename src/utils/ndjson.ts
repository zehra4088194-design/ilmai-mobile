/**
 * Incremental newline-delimited JSON parser (the backend's agent + terminal streams).
 * Partial lines are buffered across chunks, blank lines are skipped and malformed lines are reported, never thrown.
 */
export function createNdjsonParser<E>(onEvent: (e: E) => void, onMalformed?: (line: string) => void) {
  let buf = '';
  const emit = (line: string) => {
    const s = line.trim();
    if (!s) return;
    try { onEvent(JSON.parse(s) as E); } catch { onMalformed?.(s); }
  };
  return {
    push(chunk: string) {
      buf += chunk;
      let i = buf.indexOf('\n');
      while (i >= 0) { emit(buf.slice(0, i)); buf = buf.slice(i + 1); i = buf.indexOf('\n'); }
    },
    /** Flush a final line that had no trailing newline. */
    end() { const rest = buf; buf = ''; emit(rest); },
  };
}
