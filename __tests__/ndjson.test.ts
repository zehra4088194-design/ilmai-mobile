import { createNdjsonParser } from '@/utils/ndjson';

describe('createNdjsonParser', () => {
  it('emits one event per complete line and buffers partial lines across chunks', () => {
    const got: unknown[] = [];
    const p = createNdjsonParser((e) => got.push(e));
    p.push('{"type":"assistant","te');
    expect(got).toHaveLength(0);
    p.push('xt":"hi"}\n{"type":"done","iterations":1,"hitLimit":false}\n');
    expect(got).toEqual([{ type: 'assistant', text: 'hi' }, { type: 'done', iterations: 1, hitLimit: false }]);
  });
  it('handles several events in one chunk, CRLF and blank lines', () => {
    const got: unknown[] = [];
    const p = createNdjsonParser((e) => got.push(e));
    p.push('{"a":1}\r\n\n   \n{"a":2}\n');
    expect(got).toEqual([{ a: 1 }, { a: 2 }]);
  });
  it('reports malformed lines without throwing and keeps going', () => {
    const got: unknown[] = []; const bad: string[] = [];
    const p = createNdjsonParser((e) => got.push(e), (l) => bad.push(l));
    p.push('not json\n{"ok":true}\n');
    expect(bad).toEqual(['not json']);
    expect(got).toEqual([{ ok: true }]);
  });
  it('flushes a final line without a trailing newline on end()', () => {
    const got: unknown[] = [];
    const p = createNdjsonParser((e) => got.push(e));
    p.push('{"type":"exit","code":0,"durationMs":5}');
    expect(got).toHaveLength(0);
    p.end();
    expect(got).toEqual([{ type: 'exit', code: 0, durationMs: 5 }]);
  });
  it('keeps multi-byte JSON strings intact', () => {
    const got: unknown[] = [];
    const p = createNdjsonParser((e) => got.push(e));
    p.push('{"text":"سلام 👋"}\n');
    expect(got).toEqual([{ text: 'سلام 👋' }]);
  });
});
