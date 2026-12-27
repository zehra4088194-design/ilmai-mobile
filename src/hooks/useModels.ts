import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRefreshOnFocus } from './useRefreshOnFocus';
import { meApi, toMessage } from '@/services/api';
import type { ModelsResponse, UserFeature } from '@/types/api';
import { parallelLimit, reconcileSelection, toggleModel, type ModelSelection } from '@/utils/modelSelection';

const EMPTY: ModelSelection = { selected: [], compareMode: false };

/** Refresh model and feature entitlements together, and never expose a stale account's selection. */
export function useModels() {
  const { me, session } = useAuth();
  const userId = session?.user.id ?? '';
  const scope = `${userId}:${me?.plan ?? ''}:${me?.isAdmin ?? false}`;
  const [snapshot, setSnapshot] = useState<{ scope: string; userId: string; tick: number; catalog: ModelsResponse; features: UserFeature[]; selection: ModelSelection } | null>(null);
  const [failure, setFailure] = useState<{ scope: string; tick: number; message: string } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    if (!userId) return;
    Promise.all([meApi.models(), meApi.features()])
      .then(([catalog, features]) => {
        if (!alive) return;
        if (!Array.isArray(catalog.models) || !Array.isArray(features)) throw new Error('The model service returned an invalid response.');
        const verified = { ...catalog, multi: catalog.multi && features.some(f => f.key === 'compare_models' && f.state === 'active') };
        setSnapshot(previous => ({
          scope, userId, tick, catalog: verified, features,
          selection: reconcileSelection(verified, previous?.userId === userId ? previous.selection : EMPTY),
        }));
        setFailure(null);
      })
      .catch((e: unknown) => { if (alive) setFailure({ scope, tick, message: toMessage(e) }); });
    return () => { alive = false; };
  }, [tick, scope, userId]);

  const retry = useCallback(() => { setTick(t => t + 1); }, []);
  useRefreshOnFocus(retry);
  const current = snapshot?.scope === scope && snapshot?.tick === tick ? snapshot : null;
  const error = failure?.scope === scope && failure?.tick === tick ? failure.message : null;
  const loading = !current && !error;
  const setCompareMode = useCallback((enabled: boolean) => {
    setSnapshot(prev => prev?.scope === scope && prev.tick === tick
      ? { ...prev, selection: reconcileSelection(prev.catalog, { ...prev.selection, compareMode: enabled }) } : prev);
  }, [scope, tick]);
  const toggle = useCallback((id: string) => {
    setSnapshot(prev => prev?.scope === scope && prev.tick === tick
      ? { ...prev, selection: toggleModel(prev.catalog, prev.selection, id) } : prev);
  }, [scope, tick]);
  const features = current?.features ?? [];
  const featureState = (key: string) => features.find(f => f.key === key)?.state;
  return {
    models: current?.catalog.models ?? [],
    features, multi: !!current?.catalog.multi && parallelLimit(current.catalog.maxParallel) > 1,
    maxParallel: parallelLimit(current?.catalog.maxParallel ?? 1),
    selected: current?.selection.selected ?? [],
    compareMode: current?.selection.compareMode ?? false,
    setCompareMode, toggle, loading, error, retry, featureState,
  };
}
