import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRefreshOnFocus } from './useRefreshOnFocus';
import { meApi, toMessage } from '@/services/api';
import type { ModelInfo, UserFeature } from '@/types/api';

/** Loads models + feature flags and holds the (multi-)selection. Auto is the default when available. */
export function useModels() {
  const {me,session}=useAuth();
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [features, setFeatures] = useState<UserFeature[]>([]);
  const [multi, setMulti] = useState(false);
  const [maxParallel, setMaxParallel] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([meApi.models(), meApi.features().catch(() => [] as UserFeature[])])
      .then(([m, f]) => {
        if (!alive) return;
        setModels(m.models); setMulti(m.multi); setMaxParallel(m.maxParallel); setFeatures(f); setError(null);
        setSelected((cur) => { const valid=cur.filter(id=>m.models.some(x=>x.id===id&&!x.locked)).slice(0,m.multi?m.maxParallel:1); return valid.length?valid:[m.models.find(x=>x.id==='auto'&&!x.locked)?.id ?? m.models.find(x=>x.id===m.default&&!x.locked)?.id ?? m.models.find(x=>!x.locked)?.id ?? ''].filter(Boolean); });
      })
      .catch((e: unknown) => { if (alive) {setError(toMessage(e));setFeatures([]);setModels([]);setSelected([]);} })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [tick, me?.plan, session?.user.id]);

  const retry = useCallback(() => { setLoading(true); setError(null); setTick((t) => t + 1); }, []);
  useRefreshOnFocus(retry);
  const toggle = useCallback((id: string) => {
    setSelected((cur) => {
      if (maxParallel <= 1 || !multi) return [id];
      if (cur.includes(id)) return cur.length > 1 ? cur.filter((x) => x !== id) : cur;
      return cur.length >= maxParallel ? cur : [...cur, id];
    });
  }, [multi, maxParallel]);

  const featureState = (key: string) => features.find((f) => f.key === key)?.state;
  return { models, features, multi, maxParallel, selected, toggle, loading, error, retry, featureState };
}
