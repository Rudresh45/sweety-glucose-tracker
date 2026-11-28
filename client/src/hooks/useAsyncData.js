import { useCallback, useEffect, useState } from "react";
import { apiError } from "../services/api";

export function useAsyncData(load) {
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ load, revision, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ load, revision, error: apiError(error).message });
      });
    return () => controller.abort();
  }, [load, revision]);

  const current =
    result?.load === load && result.revision === revision ? result : null;
  return {
    data: current?.data,
    error: current?.error,
    loading: Boolean(load && !current),
    refresh,
  };
}
