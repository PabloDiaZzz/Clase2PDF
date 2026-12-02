import { useCallback, useEffect, useState } from "react";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { isTauriRuntime } from "@/services/engine.api";

export type UpdateStatus = "idle" | "downloading" | "ready" | "error";

export function useUpdater() {
  const [status, setStatus] = useState<UpdateStatus>("idle");
  const [version, setVersion] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [updateHandle, setUpdateHandle] = useState<Update | null>(null);

  const installAndRelaunch = useCallback(async (handleOverride?: Update) => {
    const target = handleOverride ?? updateHandle;
    if (!target) return;
    setStatus("downloading");
    setError(null);
    setProgress(0);
    let downloaded = 0;
    let totalLength = 0;
    try {
      await target.downloadAndInstall((event) => {
        if (event.event === "Started") {
          totalLength = event.data.contentLength ?? 0;
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          if (totalLength > 0) {
            setProgress(Math.min(100, Math.round((downloaded / totalLength) * 100)));
          }
        } else if (event.event === "Finished") {
          setProgress(100);
          setStatus("ready");
        }
      });
      await relaunch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo completar la actualización.");
      setStatus("error");
    }
  }, [updateHandle]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cancelled = false;
    void check()
      .then((update) => {
        if (cancelled || !update) return;
        setUpdateHandle(update);
        setVersion(update.version);
        void installAndRelaunch(update);
      })
      .catch(() => {
        // Silent when offline or release manifest unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, [installAndRelaunch]);

  return {
    status,
    version,
    progress,
    error,
    retry: () => void installAndRelaunch(),
  };
}
