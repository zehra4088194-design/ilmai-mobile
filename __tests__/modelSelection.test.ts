import { parallelLimit, reconcileSelection, toggleModel } from '@/utils/modelSelection';
import type { ModelInfo, ModelsResponse } from '@/types/api';

const model = (id: string, locked = false, enabled = true) => ({ id, locked, enabled } as ModelInfo);
const catalog: ModelsResponse = { default: 'preferred', multi: true, maxParallel: 2,
  models: [model('auto'), model('preferred'), model('other'), model('locked', true), model('disabled', false, false)] };
it('starts single and follows the backend preferred model rather than charging multiple by default', () => {
  const selection = reconcileSelection(catalog, {selected: [], compareMode: false});
  expect(selection).toEqual({selected: ['preferred'], compareMode: false});
  expect(toggleModel(catalog, selection, 'other')).toEqual({selected: ['other'], compareMode: false});
});
it('compares only after explicit opt-in and respects max parallel selection', () => {
  const selection = reconcileSelection(catalog, {selected: ['preferred'], compareMode: true});
  const two = toggleModel(catalog, selection, 'other');
  expect(two.selected).toEqual(['preferred', 'other']);
  expect(toggleModel(catalog, two, 'auto')).toEqual(two);
  expect(reconcileSelection(catalog, {...two, compareMode: false}).selected).toEqual(['preferred']);
});
it('drops stale or denied models and collapses on entitlement loss', () => {
  const selection = reconcileSelection({...catalog, multi: false}, {selected: ['locked', 'disabled', 'other', 'other', 'auto'], compareMode: true});
  expect(selection).toEqual({selected: ['other'], compareMode: false});
  expect(toggleModel(catalog, selection, 'locked')).toEqual(selection);
  expect(parallelLimit(1000)).toBe(25);
  expect(parallelLimit(0)).toBe(1);
});
