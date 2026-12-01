import { useCallback, useEffect, useState } from "react";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { isTauriRuntime } from "@/services/engine.api";

export type UpdateStatus = "idle" | "available" | "downloading" | "ready" | "error";

export function useUpdater() {
  const [status, setStatus] = useState<UpdateStatus>("idle");
  const [version, setVersion] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [updateHandle, setUpdateHandle] = useState<Update | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(false);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cancelled = false;
    void check()
      .then((update) => {
        if (!cancelled && update) {
          setUpdateHandle(update);
          setVersion(update.version);
          setStatus("available");
        }
      })
      .catch(() => {
        // Silent when offline or release manifest unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const installAndRelaunch = useCallback(async () => {
    if (!updateHandle) return;
    setStatus("downloading");
    let downloaded = 0;
    let totalLength = 0;
    try {
      await updateHandle.downloadAndInstall((event) => {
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
    } catch {
      setStatus("error");
    }
  }, [updateHandle]);

  const dismiss = useCallback(() => setDismissed(true), []);

  return {
    status,
    version,
    progress,
    dismissed,
    installAndRelaunch,
    dismiss,
  };
}
