import { AlertTriangle, ArrowDown, ArrowLeftRight, ArrowUp, Plus, Search, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { formatBytes, formatDuration } from "@/lib/format";
import type { DroppedFile, FileKind } from "@/types/pipeline.types";

interface FileTableViewProps {
  files: DroppedFile[];
  audioDurations?: Record<string, number>;
  onAddByKind: (kind: FileKind) => void;
  onToggleDocRole: (path: string) => void;
  onRemove: (path: string) => void;
  onMoveAudio?: (path: string, direction: "up" | "down") => void;
}

type FilterTab = "all" | FileKind;

export function FileTableView({
  files,
  audioDurations,
  onAddByKind,
  onToggleDocRole,
  onRemove,
  onMoveAudio,
}: FileTableViewProps) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [query, setQuery] = useState("");

  const counts = {
    all: files.length,
    audio: files.filter((f) => f.kind === "audio").length,
    base_notes: files.filter((f) => f.kind === "base_notes").length,
    doc: files.filter((f) => f.kind === "doc").length,
  };

  const q = query.trim().toLowerCase();
  const visible = files.filter((f) => {
    if (filter !== "all" && f.kind !== filter) return false;
    if (q && !f.name.toLowerCase().includes(q)) return false;
    return true;
  });

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: "all", label: `Todos (${counts.all})` },
    { id: "audio", label: `Audios (${counts.audio})` },
    { id: "base_notes", label: `Apuntes base (${counts.base_notes})` },
    { id: "doc", label: `Guías (${counts.doc})` },
  ];

  const audiosOnly = files.filter((f) => f.kind === "audio");
  const missingAudio = counts.audio === 0 && (counts.base_notes > 0 || counts.doc > 0);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface-elevated dark:border-border-dark dark:bg-surface-elevated-dark">
      {missingAudio ? (
        <div
          role="status"
          className="flex items-center gap-2 border-b border-warning/40 bg-warning/10 px-3.5 py-2 text-xs font-medium text-warning"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Falta al menos un audio de clase para poder procesar este lote.</span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2.5 dark:border-border-dark">
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                filter === t.id
                  ? "bg-primary/12 text-primary dark:bg-primary-dark/15 dark:text-primary-dark"
                  : "text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted dark:text-ink-muted-dark"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar archivo…"
              className="w-44 rounded-md border border-border bg-surface py-1 pr-2.5 pl-7 text-xs text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
            />
          </div>
          <button
            type="button"
            onClick={() => onAddByKind("audio")}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-ink hover:border-primary dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Audio
          </button>
          <button
            type="button"
            onClick={() => onAddByKind("base_notes")}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-ink hover:border-primary dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Apuntes
          </button>
          <button
            type="button"
            onClick={() => onAddByKind("doc")}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-ink hover:border-primary dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Guía
          </button>
        </div>
      </div>

      <div className="max-h-[420px] overflow-y-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-border bg-surface text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark">
            <tr>
              <th className="px-4 py-2 font-medium">Archivo</th>
              <th className="w-36 px-3 py-2 font-medium">Grupo</th>
              <th className="w-20 px-3 py-2 text-right font-medium">Tamaño</th>
              <th className="w-10 px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border dark:divide-border-dark">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-ink-muted dark:text-ink-muted-dark">
                  No hay archivos que coincidan.
                </td>
              </tr>
            ) : (
              visible.map((item) => {
                const durSec = item.kind === "audio" ? audioDurations?.[item.path] : undefined;
                const audioIdx = item.kind === "audio" ? audiosOnly.findIndex((a) => a.path === item.path) : -1;
                return (
                <tr key={item.path} className="hover:bg-surface/60 dark:hover:bg-surface-dark/60">
                  <td className="max-w-[260px] truncate px-4 py-2 font-medium text-ink dark:text-ink-dark" title={item.path}>
                    <span className="inline-flex max-w-full items-center gap-2">
                      <span className="truncate">{item.name}</span>
                      {durSec && durSec > 0 ? (
                        <span className="shrink-0 rounded-sm bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-primary dark:bg-primary-dark/15 dark:text-primary-dark">
                          {formatDuration(durSec)}
                        </span>
                      ) : null}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {item.kind === "audio" ? (
                      <div className="inline-flex items-center gap-1.5">
                        <span className="inline-flex items-center rounded-sm border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark">
                          Audio
                        </span>
                        {onMoveAudio && audiosOnly.length > 1 ? (
                          <span className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={audioIdx <= 0}
                              onClick={() => onMoveAudio(item.path, "up")}
                              className="rounded-sm p-0.5 text-ink-muted hover:text-ink disabled:opacity-30 dark:text-ink-muted-dark dark:hover:text-ink-dark"
                              aria-label={`Subir ${item.name}`}
                            >
                              <ArrowUp className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={audioIdx === -1 || audioIdx >= audiosOnly.length - 1}
                              onClick={() => onMoveAudio(item.path, "down")}
                              className="rounded-sm p-0.5 text-ink-muted hover:text-ink disabled:opacity-30 dark:text-ink-muted-dark dark:hover:text-ink-dark"
                              aria-label={`Bajar ${item.name}`}
                            >
                              <ArrowDown className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleDocRole(item.path)}
                        title="Clic para cambiar entre Apuntes base y Guía"
                        className={cn(
                          "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[11px] font-medium transition-colors",
                          item.kind === "base_notes"
                            ? "bg-success/12 text-success hover:bg-success/20"
                            : "border border-border bg-surface text-ink hover:border-primary dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark",
                        )}
                      >
                        <span>{item.kind === "base_notes" ? "Apuntes base" : "Guía"}</span>
                        <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-muted dark:text-ink-muted-dark">
                    {item.sizeBytes !== undefined ? formatBytes(item.sizeBytes) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => onRemove(item.path)}
                      className="rounded-sm p-1 text-ink-muted hover:bg-danger/10 hover:text-danger dark:text-ink-muted-dark"
                      aria-label={`Quitar ${item.name}`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
