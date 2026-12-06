import { useCallback, useEffect, useRef, useState } from "react";
import {
  isTauriRuntime,
  pickFiles,
  pickFilesBrowser,
  pickFilesByKind,
  pickFolder,
  pickFolderBrowserFiles,
  scanPaths,
  subscribeFileDrop,
} from "@/services/engine.api";
import type { DroppedFile, FileKind } from "@/types/pipeline.types";

const naturalCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function useWorkspaceFiles(
  onNotice?: (message: string, tone?: "info" | "warning") => void,
) {
  const [folder, setFolder] = useState<string | null>(null);
  const [files, setFiles] = useState<DroppedFile[]>([]);
  const [scanning, setScanning] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;

  const mergeScanned = useCallback((incoming: DroppedFile[]) => {
    let skipped = 0;
    setFiles((prev) => {
      const byPath = new Map(prev.map((f) => [f.path, f]));
      const sortedIncoming = [...incoming].sort((a, b) => naturalCollator.compare(a.name, b.name));
      for (const item of sortedIncoming) {
        if (!byPath.has(item.path)) {
          byPath.set(item.path, item);
        } else {
          skipped += 1;
        }
      }
      return Array.from(byPath.values());
    });
    if (skipped > 0) {
      onNoticeRef.current?.(
        skipped === 1
          ? "1 archivo ya estaba en el lote (duplicado omitido)."
          : `${skipped} archivos ya estaban en el lote (duplicados omitidos).`,
        "warning",
      );
    }
  }, []);

  const ingestPaths = useCallback(
    async (paths: string[], replaceFolder?: string | null) => {
      if (paths.length === 0) return;
      setScanning(true);
      setScanError(null);
      try {
        const scanned = await scanPaths(paths);
        if (replaceFolder !== undefined) {
          setFolder(replaceFolder);
          setFiles(scanned);
        } else {
          mergeScanned(scanned);
        }
      } catch (err) {
        setScanError(err instanceof Error ? err.message : String(err));
      } finally {
        setScanning(false);
      }
    },
    [mergeScanned],
  );

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void subscribeFileDrop(
      (paths) => {
        void ingestPaths(paths);
      },
      setIsDragging,
    ).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [ingestPaths]);

  const chooseFolder = useCallback(async () => {
    if (!isTauriRuntime()) {
      const res = await pickFolderBrowserFiles();
      if (!res) return;
      setFolder(res.folderName);
      setFiles(res.files);
      setScanError(null);
      return;
    }
    const picked = await pickFolder();
    if (!picked) return;
    await ingestPaths([picked], picked);
  }, [ingestPaths]);

  const chooseFiles = useCallback(async () => {
    if (!isTauriRuntime()) {
      const picked = await pickFilesBrowser();
      if (picked.length > 0) mergeScanned(picked);
      return;
    }
    const picked = await pickFiles();
    if (picked.length === 0) return;
    await ingestPaths(picked);
  }, [ingestPaths, mergeScanned]);

  const chooseFilesForKind = useCallback(
    async (kind: FileKind) => {
      if (!isTauriRuntime()) {
        const picked = await pickFilesBrowser(kind);
        if (picked.length > 0) mergeScanned(picked);
        return;
      }
      const picked = await pickFilesByKind(kind);
      if (picked.length === 0) return;
      setScanning(true);
      setScanError(null);
      try {
        const scanned = await scanPaths(picked);
        const forced = scanned.map((item) => ({ ...item, kind }));
        mergeScanned(forced);
      } catch (err) {
        setScanError(err instanceof Error ? err.message : String(err));
      } finally {
        setScanning(false);
      }
    },
    [mergeScanned],
  );

  const removeFile = useCallback((path: string) => {
    setFiles((prev) => prev.filter((f) => f.path !== path));
  }, []);

  const toggleDocRole = useCallback((path: string) => {
    setFiles((prev) =>
      prev.map((f) => {
        if (f.path !== path || f.kind === "audio") return f;
        return { ...f, kind: f.kind === "base_notes" ? "doc" : "base_notes" };
      }),
    );
  }, []);

  const moveFilesToKind = useCallback((paths: string[], targetKind: "base_notes" | "doc") => {
    if (paths.length === 0) return;
    const targetSet = new Set(paths);
    setFiles((prev) =>
      prev.map((f) => {
        if (!targetSet.has(f.path) || f.kind === "audio") return f;
        return { ...f, kind: targetKind };
      }),
    );
  }, []);

  const moveAudio = useCallback((path: string, direction: "up" | "down") => {
    setFiles((prev) => {
      const audioIndices = prev
        .map((f, idx) => (f.kind === "audio" ? idx : -1))
        .filter((idx) => idx !== -1);
      const pos = audioIndices.findIndex((idx) => prev[idx]?.path === path);
      if (pos === -1) return prev;
      const targetPos = direction === "up" ? pos - 1 : pos + 1;
      if (targetPos < 0 || targetPos >= audioIndices.length) return prev;
      const next = [...prev];
      const i = audioIndices[pos];
      const j = audioIndices[targetPos];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }, []);

  const reorderAudio = useCallback((fromPath: string, toPath: string) => {
    if (fromPath === toPath) return;
    setFiles((prev) => {
      const audioItems = prev.filter((f) => f.kind === "audio");
      const fromIdx = audioItems.findIndex((f) => f.path === fromPath);
      const toIdx = audioItems.findIndex((f) => f.path === toPath);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const reordered = [...audioItems];
      const [moved] = reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moved);
      let cursor = 0;
      return prev.map((f) => (f.kind === "audio" ? reordered[cursor++] : f));
    });
  }, []);

  const clearAll = useCallback(() => {
    setFolder(null);
    setFiles([]);
    setScanError(null);
  }, []);

  const audios = files.filter((f) => f.kind === "audio");
  const baseNotes = files.filter((f) => f.kind === "base_notes");
  const docs = files.filter((f) => f.kind === "doc");

  return {
    folder,
    files,
    audios,
    baseNotes,
    docs,
    scanning,
    isDragging,
    scanError,
    chooseFolder,
    chooseFiles,
    chooseFilesForKind,
    removeFile,
    toggleDocRole,
    moveFilesToKind,
    moveAudio,
    reorderAudio,
    clearAll,
  };
}
