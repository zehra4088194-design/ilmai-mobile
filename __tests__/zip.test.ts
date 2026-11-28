import { createZip } from '@/utils/zip';

describe('createZip', () => {
  it('writes a valid uncompressed UTF-8 ZIP structure', () => {
    const bytes = createZip([{ path: 'src/index.ts', content: 'export default 1;' }]);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint16(6, true)).toBe(0x0800);
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
    expect(view.getUint16(bytes.length - 14, true)).toBe(1);
  });

  it('rejects traversal and empty project paths', () => {
    expect(() => createZip([{ path: '../secrets.txt', content: 'no' }])).toThrow('Unsafe project file path');
    expect(() => createZip([{ path: '', content: 'no' }])).toThrow('Unsafe project file path');
  });
});
