import { useCallback, useEffect, useState } from "react";
import { addApiKey, deleteApi, listApis, testApis } from "@/services/engine.api";
import type { ApiKeyEntry, ApiTestResult } from "@/types/pipeline.types";

export function useApiKeys() {
  const [keys, setKeys] = useState<ApiKeyEntry[]>([]);
  const [testMap, setTestMap] = useState<Record<number, ApiTestResult>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [testing, setTesting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const runTests = useCallback(async () => {
    setTesting(true);
    setError(null);
    try {
      const results = await testApis();
      const map: Record<number, ApiTestResult> = {};
      for (const item of results) {
        map[item.slot] = item;
      }
      setTestMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setTesting(false);
    }
  }, []);

  const refresh = useCallback(
    async (autoTest = false) => {
      setLoading(true);
      setError(null);
      try {
        const items = await listApis();
        setKeys(items);
        if (autoTest && items.length > 0) {
          void runTests();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [runTests],
  );

  useEffect(() => {
    void refresh(true);
  }, [refresh]);

  const add = useCallback(
    async (rawKey: string, verify: boolean) => {
      setError(null);
      await addApiKey(rawKey.trim(), verify);
      await refresh(true);
    },
    [refresh],
  );

  const remove = useCallback(
    async (slot: number) => {
      setError(null);
      await deleteApi(slot);
      setTestMap((prev) => {
        const next = { ...prev };
        delete next[slot];
        return next;
      });
      await refresh(false);
    },
    [refresh],
  );

  return {
    keys,
    testMap,
    loading,
    testing,
    error,
    refresh,
    add,
    remove,
    runTests,
  };
}
