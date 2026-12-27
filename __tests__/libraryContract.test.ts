import { LIBRARY_KINDS } from '@/types/api';
it('uses the web /api/library accepted filter enum, not the invalid document alias', () => {
  expect(LIBRARY_KINDS).toEqual(['all','image','video','audio','pdf','pptx','docx','file']);
});
