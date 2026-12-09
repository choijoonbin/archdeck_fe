import { useCallback, useEffect, useRef, useState } from "react";
import { request } from "../../services/apiClient";
export function useResearchResource<T>(path: string, initial: T) {
  const [value, setValue] = useState<T>(initial),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const active = useRef(true),
    inFlight = useRef(false);
  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const data = await request<T>(path);
      if (active.current) {
        setValue(data);
        setError("");
      }
    } catch (e) {
      if (active.current) setError((e as Error).message);
    } finally {
      inFlight.current = false;
      if (active.current) setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    active.current = true;
    refresh();
    return () => {
      active.current = false;
    };
  }, [refresh]);
  return { value, error, loading, refresh };
}
