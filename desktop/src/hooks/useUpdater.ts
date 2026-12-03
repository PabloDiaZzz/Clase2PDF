import { useCallback, useEffect, useRef, useState } from "react";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { cancelPipeline, isTauriRuntime } from "@/services/engine.api";

export type UpdateStatus = "idle" | "downloading" | "ready" | "error";

export function useUpdater() {
  const [status, setStatus] = useState<UpdateStatus>("idle");
  const [version, setVersion] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);

  const updateRef = useRef<Update | null>(null);
  const startedRef = useRef(false);
  const downloadingRef = useRef(false);
  const msgTimerRef = useRef<number | null>(null);

  const flashMessage = useCallback((msg: string) => {
    setCheckMessage(msg);
    if (msgTimerRef.current !== null) {
      window.clearTimeout(msgTimerRef.current);
    }
    msgTimerRef.current = window.setTimeout(() => {
      setCheckMessage(null);
    }, 3500);
  }, []);

  const installAndRelaunch = useCallback(async (handleOverride?: Update) => {
    if (downloadingRef.current) return;
    const target = handleOverride ?? updateRef.current;
    if (!target) return;

    downloadingRef.current = true;
    setStatus("downloading");
    setError(null);
    setProgress(0);
    let downloaded = 0;
    let totalLength = 0;
    try {
      await cancelPipeline().catch(() => {});
      await target.downloadAndInstall((event) => {
        if (event.event === "Started") {
          totalLength = event.data.contentLength ?? 0;
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          if (totalLength > 0) {
            const nextPct = Math.min(100, Math.round((downloaded / totalLength) * 100));
            setProgress((prev) => Math.max(prev, nextPct));
          }
        } else if (event.event === "Finished") {
          setProgress(100);
          setStatus("ready");
        }
      });
      await relaunch();
    } catch (err) {
      downloadingRef.current = false;
      setError(err instanceof Error ? err.message : "No se pudo completar la actualización.");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!isTauriRuntime() || startedRef.current) return;
    startedRef.current = true;
    void check()
      .then((update) => {
        if (!update) return;
        updateRef.current = update;
        setVersion(update.version);
        void installAndRelaunch(update);
      })
      .catch(() => {
        // Silent when offline or release manifest unavailable.
      });
  }, [installAndRelaunch]);

  const checkNow = useCallback(async () => {
    if (!isTauriRuntime()) {
      flashMessage("Solo en app escritorio");
      return;
    }
    if (checking || downloadingRef.current) return;
    setChecking(true);
    setCheckMessage(null);
    try {
      const update = await check();
      if (update) {
        updateRef.current = update;
        setVersion(update.version);
        void installAndRelaunch(update);
      } else {
        flashMessage("Al día ✓");
      }
    } catch {
      flashMessage("Sin conexión");
    } finally {
      setChecking(false);
    }
  }, [checking, flashMessage, installAndRelaunch]);

  return {
    status,
    version,
    progress,
    error,
    checking,
    checkMessage,
    checkNow,
    retry: () => void installAndRelaunch(),
  };
}
