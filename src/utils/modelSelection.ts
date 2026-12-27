import type { ModelInfo, ModelsResponse } from '@/types/api';

export type ModelSelection = { selected: string[]; compareMode: boolean };

export function parallelLimit(value: number): number {
  return Math.max(1, Math.min(25, Math.floor(Number(value) || 1)));
}

const usable = (models: ModelInfo[], id: string | null) =>
  models.some(model => model.id === id && model.enabled && !model.locked);

/** Default to single-model chat. Only a deliberate opt-in can trigger multiple model requests. */
export function reconcileSelection(catalog: ModelsResponse, current: ModelSelection): ModelSelection {
  const compareMode = current.compareMode && catalog.multi && parallelLimit(catalog.maxParallel) > 1;
  const selected = [...new Set(current.selected)].filter(id => usable(catalog.models, id))
    .slice(0, compareMode ? parallelLimit(catalog.maxParallel) : 1);
  const fallback = usable(catalog.models, catalog.default)
    ? catalog.default
    : catalog.models.find(model => model.enabled && !model.locked)?.id;
  return { compareMode, selected: selected.length ? selected : fallback ? [fallback] : [] };
}

export function toggleModel(catalog: ModelsResponse, selection: ModelSelection, id: string): ModelSelection {
  if (!usable(catalog.models, id)) return selection;
  const current = reconcileSelection(catalog, selection);
  if (!current.compareMode) return { ...current, selected: [id] };
  if (current.selected.includes(id)) {
    return current.selected.length === 1 ? current : { ...current, selected: current.selected.filter(value => value !== id) };
  }
  return current.selected.length >= parallelLimit(catalog.maxParallel)
    ? current : { ...current, selected: [...current.selected, id] };
}
