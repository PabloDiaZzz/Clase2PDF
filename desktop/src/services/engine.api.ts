import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { openPath, openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";
import {
  PipelineNdjsonEventSchema,
  type ApiKeyEntry,
  type ApiTestResult,
  type AudioEstimate,
  type DroppedFile,
  type ErrorLogPayload,
  type ExportFormat,
  type FileKind,
  type HistoryEntry,
  type PipelineErrorPayload,
  type PipelineNdjsonEvent,
  type PipelineResultData,
  type PipelineRunConfig,
} from "@/types/pipeline.types";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

// Lightweight browser preview state when running `npm run dev` outside Tauri.
const mockKeys: ApiKeyEntry[] = [{ slot: 1, masked: "AIza...demo" }];

export async function listApis(): Promise<ApiKeyEntry[]> {
  if (!isTauriRuntime()) return [...mockKeys];
  return invoke<ApiKeyEntry[]>("list_apis");
}

export async function addApiKey(key: string, verify: boolean): Promise<{ slot: number; totalKeys: number }> {
  if (!isTauriRuntime()) {
    const nextSlot = (mockKeys.at(-1)?.slot ?? 0) + 1;
    mockKeys.push({ slot: nextSlot, masked: `${key.slice(0, 4)}...${key.slice(-4)}` });
    return { slot: nextSlot, totalKeys: mockKeys.length };
  }
  return invoke<{ slot: number; totalKeys: number }>("add_api_key", { key, verify });
}

export async function testApis(): Promise<ApiTestResult[]> {
  if (!isTauriRuntime()) {
    return mockKeys.map((k) => ({ slot: k.slot, masked: k.masked, ok: true, error: "" }));
  }
  return invoke<ApiTestResult[]>("test_apis");
}

export async function deleteApi(slot: number): Promise<void> {
  if (!isTauriRuntime()) {
    const idx = mockKeys.findIndex((k) => k.slot === slot);
    if (idx >= 0) mockKeys.splice(idx, 1);
    return;
  }
  await invoke("delete_api", { slot });
}

export async function scanPaths(paths: string[]): Promise<DroppedFile[]> {
  if (!isTauriRuntime()) {
    return paths.map((p) => {
      const name = p.split(/[\\/]/).pop() ?? p;
      const lower = name.toLowerCase();
      const isAudio = /\.(mp3|mp4|m4a|aac|mka|wav|ogg|opus|flac|webm|wma)$/i.test(lower);
      const kind = isAudio ? "audio" : lower.startsWith("apuntes") ? "base_notes" : "doc";
      return { path: p, name, kind };
    });
  }
  return invoke<DroppedFile[]>("scan_paths", { paths });
}

const AUDIO_RE = /\.(mp3|mp4|m4a|aac|mka|wav|ogg|opus|flac|webm|wma|mkv|mov)$/i;
const DOC_RE = /\.(pdf|docx|txt|md)$/i;

function classifyBrowserFile(file: File, forcedKind?: FileKind): DroppedFile | null {
  const name = file.name;
  if (name.startsWith("~$") || name.startsWith("APUNTES_") || name.startsWith("TRANSCRIPCION_")) {
    return null;
  }
  let kind: FileKind | null = forcedKind ?? null;
  if (!kind) {
    if (AUDIO_RE.test(name)) kind = "audio";
    else if (DOC_RE.test(name)) kind = name.toLowerCase().startsWith("apuntes") ? "base_notes" : "doc";
  }
  if (!kind) return null;
  const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  return {
    path: relPath && relPath.length > 0 ? relPath : name,
    name,
    kind,
    sizeBytes: file.size,
  };
}

function openBrowserFilePicker(opts: { directory?: boolean; accept?: string }): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    if (opts.directory) {
      input.setAttribute("webkitdirectory", "");
      input.setAttribute("directory", "");
    } else if (opts.accept) {
      input.accept = opts.accept;
    }
    let settled = false;
    const finish = (list: File[]) => {
      if (settled) return;
      settled = true;
      resolve(list);
    };
    input.onchange = () => finish(input.files ? Array.from(input.files) : []);
    window.addEventListener("focus", () => window.setTimeout(() => finish([]), 350), { once: true });
    input.click();
  });
}

export async function pickFolderBrowserFiles(): Promise<{ folderName: string; files: DroppedFile[] } | null> {
  const picked = await openBrowserFilePicker({ directory: true });
  if (picked.length === 0) return null;
  const firstRel = (picked[0] as File & { webkitRelativePath?: string }).webkitRelativePath || "";
  const folderName = firstRel.includes("/") ? firstRel.split("/")[0] : "Carpeta seleccionada";
  const files = picked
    .map((f) => classifyBrowserFile(f))
    .filter((item): item is DroppedFile => item !== null)
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  return { folderName, files };
}

export async function pickFilesBrowser(forcedKind?: FileKind): Promise<DroppedFile[]> {
  const acceptByKind: Record<FileKind, string> = {
    audio: ".mp3,.mp4,.m4a,.aac,.mka,.wav,.ogg,.opus,.flac,.webm,.wma,.mkv,.mov",
    base_notes: ".pdf,.docx,.txt,.md",
    doc: ".pdf,.docx,.txt,.md",
  };
  const accept = forcedKind
    ? acceptByKind[forcedKind]
    : `${acceptByKind.audio},${acceptByKind.doc}`;
  const picked = await openBrowserFilePicker({ accept });
  return picked
    .map((f) => classifyBrowserFile(f, forcedKind))
    .filter((item): item is DroppedFile => item !== null);
}

export async function pickFolder(title = "Elegir carpeta de clase"): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await openDialog({ directory: true, multiple: false, title });
  return typeof selected === "string" ? selected : null;
}

export async function pickFiles(): Promise<string[]> {
  if (!isTauriRuntime()) return [];
  const selected = await openDialog({
    directory: false,
    multiple: true,
    title: "Añadir audios o documentos",
    filters: [
      {
        name: "Audios y documentos",
        extensions: [
          "mp3",
          "mp4",
          "m4a",
          "aac",
          "mka",
          "wav",
          "ogg",
          "opus",
          "flac",
          "webm",
          "wma",
          "mkv",
          "mov",
          "pdf",
          "docx",
          "txt",
          "md",
        ],
      },
    ],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickFilesByKind(kind: FileKind): Promise<string[]> {
  if (!isTauriRuntime()) return [];
  const configByKind: Record<FileKind, { title: string; name: string; extensions: string[] }> = {
    audio: {
      title: "Añadir audios o vídeos de clase",
      name: "Audios y vídeos",
      extensions: ["mp3", "mp4", "m4a", "aac", "mka", "wav", "ogg", "opus", "flac", "webm", "wma", "mkv", "mov"],
    },
    base_notes: {
      title: "Añadir apuntes base",
      name: "Documentos",
      extensions: ["pdf", "docx", "txt", "md"],
    },
    doc: {
      title: "Añadir guías y temarios",
      name: "Documentos",
      extensions: ["pdf", "docx", "txt", "md"],
    },
  };
  const cfg = configByKind[kind];
  const selected = await openDialog({
    directory: false,
    multiple: true,
    title: cfg.title,
    filters: [{ name: cfg.name, extensions: cfg.extensions }],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function runPipeline(config: PipelineRunConfig): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error("La ejecución real requiere abrir la aplicación de escritorio Clase2PDF.");
  }
  await invoke("run_pipeline", { config });
}

export async function cancelPipeline(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("cancel_pipeline");
}

export async function openLocalFile(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await openPath(path);
}

export async function revealLocalItem(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await revealItemInDir(path);
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!isTauriRuntime()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await openUrl(url);
}

export async function subscribePipelineEvents(handlers: {
  onEvent: (ev: PipelineNdjsonEvent) => void;
  onDone: (res: PipelineResultData) => void;
  onError: (err: PipelineErrorPayload) => void;
}): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  const unlisteners: UnlistenFn[] = [];
  unlisteners.push(
    await listen<unknown>("pipeline:event", (msg) => {
      const parsed = PipelineNdjsonEventSchema.safeParse(msg.payload);
      if (parsed.success) {
        handlers.onEvent(parsed.data);
      }
    }),
  );
  unlisteners.push(
    await listen<PipelineResultData>("pipeline:done", (msg) => {
      handlers.onDone(msg.payload);
    }),
  );
  unlisteners.push(
    await listen<PipelineErrorPayload>("pipeline:error", (msg) => {
      handlers.onError(msg.payload);
    }),
  );
  return () => {
    for (const unlisten of unlisteners) {
      unlisten();
    }
  };
}

export async function subscribeFileDrop(
  onDrop: (paths: string[]) => void,
  onDragState?: (dragging: boolean) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) {
    let depth = 0;
    const handleEnter = (ev: DragEvent) => {
      if (!ev.dataTransfer?.types?.includes("Files")) return;
      ev.preventDefault();
      depth += 1;
      onDragState?.(true);
    };
    const handleOver = (ev: DragEvent) => {
      if (!ev.dataTransfer?.types?.includes("Files")) return;
      ev.preventDefault();
    };
    const handleLeave = (ev: DragEvent) => {
      if (!ev.dataTransfer?.types?.includes("Files")) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) onDragState?.(false);
    };
    const handleDrop = (ev: DragEvent) => {
      if (!ev.dataTransfer?.types?.includes("Files")) return;
      ev.preventDefault();
      depth = 0;
      onDragState?.(false);
    };
    window.addEventListener("dragenter", handleEnter);
    window.addEventListener("dragover", handleOver);
    window.addEventListener("dragleave", handleLeave);
    window.addEventListener("drop", handleDrop);
    return () => {
      window.removeEventListener("dragenter", handleEnter);
      window.removeEventListener("dragover", handleOver);
      window.removeEventListener("dragleave", handleLeave);
      window.removeEventListener("drop", handleDrop);
    };
  }
  return getCurrentWebview().onDragDropEvent((event) => {
    const kind = event.payload.type;
    if (kind === "enter" || kind === "over") {
      onDragState?.(true);
    } else if (kind === "leave") {
      onDragState?.(false);
    } else if (kind === "drop") {
      onDragState?.(false);
      onDrop(event.payload.paths);
    }
  });
}

export async function readErrorLog(): Promise<ErrorLogPayload> {
  if (!isTauriRuntime()) {
    return {
      exists: false,
      path: "%LOCALAPPDATA%\\Clase2PDF\\last_error.log",
      content: "",
      updatedAtMs: null,
    };
  }
  return invoke<ErrorLogPayload>("read_error_log");
}

export async function clearErrorLog(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("clear_error_log");
}

export async function readSessionLog(): Promise<ErrorLogPayload> {
  if (!isTauriRuntime()) {
    return {
      exists: true,
      path: "%LOCALAPPDATA%\\Clase2PDF\\session.log",
      content: "[preview] session_start app_version=2.2.3 os=windows",
      updatedAtMs: Date.now(),
    };
  }
  return invoke<ErrorLogPayload>("read_session_log");
}

export async function clearSessionLog(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("clear_session_log");
}

export async function appendSessionLog(line: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("append_session_log", { line });
}

export async function probeAudioEstimate(
  paths: string[],
  chunkMinutes: number,
  keyCount: number,
): Promise<AudioEstimate> {
  if (paths.length === 0) {
    return { totalDurationSec: 0, estimatedChunks: 0, estimatedMinutes: 0 };
  }
  if (!isTauriRuntime()) {
    const mockSec = paths.length * 1450;
    const chunks = Math.max(paths.length, Math.ceil(mockSec / (Math.max(5, chunkMinutes) * 60)));
    return {
      totalDurationSec: mockSec,
      estimatedChunks: chunks,
      estimatedMinutes: Math.max(1, Math.ceil(chunks / Math.max(1, Math.min(3, keyCount)))),
      durations: Object.fromEntries(paths.map((p) => [p, 1450])),
    };
  }
  return invoke<AudioEstimate>("probe_audio_estimate", {
    paths,
    chunkMinutes,
    keyCount,
  });
}

const MOCK_HISTORY_KEY = "clase2pdf-mock-history";

export async function loadHistory(): Promise<HistoryEntry[]> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(MOCK_HISTORY_KEY);
      return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
    } catch {
      return [];
    }
  }
  return invoke<HistoryEntry[]>("load_history");
}

export async function addHistoryEntry(entry: HistoryEntry): Promise<HistoryEntry[]> {
  if (!isTauriRuntime()) {
    const prev = await loadHistory();
    const next = [entry, ...prev.filter((i) => i.id !== entry.id)].slice(0, 50);
    try {
      localStorage.setItem(MOCK_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    return next;
  }
  return invoke<HistoryEntry[]>("add_history_entry", { entry });
}

export async function deleteHistoryEntry(id: string): Promise<HistoryEntry[]> {
  if (!isTauriRuntime()) {
    const prev = await loadHistory();
    const next = prev.filter((i) => i.id !== id);
    try {
      localStorage.setItem(MOCK_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    return next;
  }
  return invoke<HistoryEntry[]>("delete_history_entry", { id });
}

export async function clearHistory(): Promise<void> {
  if (!isTauriRuntime()) {
    try {
      localStorage.removeItem(MOCK_HISTORY_KEY);
    } catch {
      // ignore
    }
    return;
  }
  await invoke("clear_history");
}

export async function readTextFile(path: string): Promise<string> {
  if (!isTauriRuntime()) {
    return "# Vista previa de apuntes\n\nEdita aquí el Markdown y pulsa **Guardar y re-exportar** en la app de escritorio.";
  }
  return invoke<string>("read_text_file", { path });
}

export async function readPdfBytes(path: string): Promise<Uint8Array | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  const bytes = await invoke<number[]>("read_pdf_bytes", { path });
  return new Uint8Array(bytes);
}

export async function writeTextFile(path: string, content: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("write_text_file", { path, content });
}

export async function renderMarkdown(
  mdPath: string,
  outputDir: string,
  formats: ExportFormat[],
): Promise<string[]> {
  if (!isTauriRuntime()) {
    throw new Error("La re-exportación requiere abrir la app de escritorio Clase2PDF.");
  }
  return invoke<string[]>("render_markdown", { mdPath, outputDir, formats });
}
