import { useEffect, useState } from 'react';
import { videoApi, toMessage } from '@/services/api';
import { VIDEO_TERMINAL, type VideoJob } from '@/types/api';

/** Polls one video job until it reaches a terminal state (the server rate-limits provider polling to ~15 s, so 5 s is plenty). */
export function useVideoJob(initial: VideoJob | null) {
  const [job, setJob] = useState<VideoJob | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const id = initial?.id;

  useEffect(() => {
    if (!id) return undefined;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      videoApi.get(id).then((j) => {
        if (!alive) return;
        setJob(j); setError(null);
        if (!VIDEO_TERMINAL.includes(j.status)) timer = setTimeout(tick, 5000);
      }).catch((e: unknown) => { if (alive) { setError(toMessage(e)); timer = setTimeout(tick, 8000); } });
    };
    timer = setTimeout(tick, 2500);
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [id]);

  return { job: job ?? initial, error };
}
