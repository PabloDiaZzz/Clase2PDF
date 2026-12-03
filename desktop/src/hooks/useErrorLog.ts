import { useCallback, useEffect, useState } from "react";
import { clearErrorLog, clearSessionLog, readErrorLog, readSessionLog } from "@/services/engine.api";
import type { ErrorLogPayload } from "@/types/pipeline.types";

const EMPTY_LOG: ErrorLogPayload = {
  exists: false,
  path: "",
  content: "",
  updatedAtMs: null,
};

export function useErrorLog(live: boolean) {
  const [log, setLog] = useState<ErrorLogPayload>(EMPTY_LOG);
  const [sessionLog, setSessionLog] = useState<ErrorLogPayload>(EMPTY_LOG);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [nextErr, nextSession] = await Promise.all([readErrorLog(), readSessionLog()]);
      setLog(nextErr);
      setSessionLog(nextSession);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!live) return;
    void refresh();
    const id = window.setInterval(() => {
      void refresh();
    }, 2000);
    return () => window.clearInterval(id);
  }, [live, refresh]);

  const clear = useCallback(async () => {
    setError(null);
    await clearErrorLog();
    await refresh();
  }, [refresh]);

  const clearSession = useCallback(async () => {
    setError(null);
    await clearSessionLog();
    await refresh();
  }, [refresh]);

  return {
    log,
    sessionLog,
    loading,
    error,
    hasContent: log.exists && log.content.trim().length > 0,
    refresh,
    clear,
    clearSession,
  };
}
