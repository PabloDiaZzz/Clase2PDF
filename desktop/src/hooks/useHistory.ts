import { useCallback, useEffect, useState } from "react";
import { addHistoryEntry, clearHistory, deleteHistoryEntry, loadHistory } from "@/services/engine.api";
import type { HistoryEntry } from "@/types/pipeline.types";

export function useHistory() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await loadHistory();
      setEntries(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addEntry = useCallback(async (entry: HistoryEntry) => {
    const next = await addHistoryEntry(entry);
    setEntries(next);
  }, []);

  const removeEntry = useCallback(async (id: string) => {
    const next = await deleteHistoryEntry(id);
    setEntries(next);
  }, []);

  const clearAll = useCallback(async () => {
    await clearHistory();
    setEntries([]);
  }, []);

  return { entries, loading, addEntry, removeEntry, clearAll };
}
