import { useCallback, useEffect, useState } from "react";
import { api, messageOf } from "../services/api";

/** Loads a GET address. Earlier data stays on screen while new data loads. Pass null to wait. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    setLoading(true);
    api<T>(path, { signal: controller.signal })
      .then((d) => { setData(d); setError(null); setLoading(false); })
      .catch((e) => { if (!controller.signal.aborted) { setError(messageOf(e)); setLoading(false); } });
    return () => controller.abort();
  }, [path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading, reload, setData };
}
