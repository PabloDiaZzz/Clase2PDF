import { ExternalLink, Eye, FileEdit, FolderOpen, History, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { basename, formatDuration } from "@/lib/format";
import { openLocalFile, revealLocalItem } from "@/services/engine.api";
import type { HistoryEntry, OutputMode } from "@/types/pipeline.types";

interface HistoryViewProps {
  entries: HistoryEntry[];
  loading: boolean;
  onEditMarkdown: (entry: HistoryEntry) => void;
  onPreview: (entry: HistoryEntry) => void;
  onGoToStudio: () => void;
  onDelete: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
}

type ModeFilter = "all" | OutputMode;
type DateFilter = "all" | "today" | "7d" | "30d";

export function HistoryView({
  entries,
  loading,
  onEditMarkdown,
  onPreview,
  onGoToStudio,
  onDelete,
  onClearAll,
}: HistoryViewProps) {
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const minMs =
      dateFilter === "today"
        ? startOfToday
        : dateFilter === "7d"
          ? Date.now() - 7 * 86_400_000
          : dateFilter === "30d"
            ? Date.now() - 30 * 86_400_000
            : 0;

    return entries.filter((entry) => {
      if (modeFilter !== "all" && entry.mode !== modeFilter) return false;
      if (minMs > 0 && entry.createdAtMs < minMs) return false;
      if (q) {
        const hay = `${entry.title} ${entry.outputs.map(basename).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dateFilter, entries, modeFilter, query]);

  const hasActiveFilters = query.trim().length > 0 || modeFilter !== "all" || dateFilter !== "all";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink dark:text-ink-dark">Historial de clases</h2>
          <p className="text-sm text-ink-muted dark:text-ink-muted-dark">
            Previsualiza tus apuntes, busca por tema o re-exporta en otro formato.
          </p>
        </div>

        {entries.length > 0 ? (
          <button
            type="button"
            onClick={() => void onClearAll()}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Limpiar historial
          </button>
        ) : null}
      </header>

      {entries.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border bg-surface-elevated p-3 dark:border-border-dark dark:bg-surface-elevated-dark">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted dark:text-ink-muted-dark"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar clase o archivo…"
              className="w-full rounded-md border border-border bg-surface py-1.5 pr-3 pl-8 text-xs text-ink placeholder:text-ink-muted/70 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-ink-muted-dark/70"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-md border border-border bg-surface p-0.5 dark:border-border-dark dark:bg-surface-dark">
              {(
                [
                  { id: "all", label: "Todos" },
                  { id: "apuntes", label: "Apuntes" },
                  { id: "transcripcion", label: "Transcripción" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModeFilter(tab.id)}
                  className={cn(
                    "rounded-sm px-2.5 py-1 text-xs font-medium transition-colors",
                    modeFilter === tab.id
                      ? "bg-surface-elevated text-primary shadow-xs dark:bg-surface-elevated-dark dark:text-primary-dark"
                      : "text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filtrar por fecha"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateFilter)}
              className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
            >
              <option value="all">Todas las fechas</option>
              <option value="today">Hoy</option>
              <option value="7d">Últimos 7 días</option>
              <option value="30d">Últimos 30 días</option>
            </select>
          </div>
        </div>
      ) : null}

      {loading ? (
        <p className="text-sm text-ink-muted dark:text-ink-muted-dark">Cargando historial…</p>
      ) : entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-elevated px-6 py-12 text-center dark:border-border-dark dark:bg-surface-elevated-dark">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary dark:bg-primary-dark/15 dark:text-primary-dark">
            <History className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-base font-semibold text-ink dark:text-ink-dark">Aún no hay clases registradas</p>
          <p className="mt-1 max-w-md text-sm text-ink-muted dark:text-ink-muted-dark">
            Cada clase que proceses se guardará aquí automáticamente con vista previa y acceso directo.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover dark:bg-primary-dark"
          >
            Ir a Estudio
          </button>
        </div>
      ) : filtered.length === 0 && hasActiveFilters ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-elevated px-6 py-10 text-center dark:border-border-dark dark:bg-surface-elevated-dark">
          <p className="text-sm font-semibold text-ink dark:text-ink-dark">Ninguna clase coincide con los filtros</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setModeFilter("all");
              setDateFilter("all");
            }}
            className="mt-3 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-primary dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((entry) => {
            const when = new Date(entry.createdAtMs).toLocaleString("es-ES", {
              dateStyle: "short",
              timeStyle: "short",
            });
            const hasPreview =
              entry.markdowns.length > 0 ||
              entry.outputs.some((p) => p.toLowerCase().endsWith(".pdf") || p.toLowerCase().endsWith(".md"));
            return (
              <article
                key={entry.id}
                className="rounded-lg border border-border bg-surface-elevated p-4 dark:border-border-dark dark:bg-surface-elevated-dark"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-ink dark:text-ink-dark">{entry.title}</h3>
                      <span className="rounded-sm bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary dark:bg-primary-dark/15 dark:text-primary-dark">
                        {entry.mode === "apuntes" ? "Apuntes" : "Transcripción"}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted dark:text-ink-muted-dark">
                      {when} · {entry.audioCount} {entry.audioCount === 1 ? "audio" : "audios"} (
                      {formatDuration(entry.audioDurationSec)}) · {formatDuration(entry.elapsedSec)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {hasPreview ? (
                      <button
                        type="button"
                        onClick={() => onPreview(entry)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:border-primary dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Vista previa
                      </button>
                    ) : null}
                    {entry.markdowns.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => onEditMarkdown(entry)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:border-primary dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
                      >
                        <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                        Editar / Re-exportar
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void onDelete(entry.id)}
                      className="rounded-md p-1.5 text-ink-muted hover:bg-danger/10 hover:text-danger dark:text-ink-muted-dark"
                      aria-label={`Borrar ${entry.title} del historial`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <ul className="mt-3 flex flex-wrap gap-2">
                  {entry.outputs.map((outPath) => (
                    <li
                      key={outPath}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs dark:border-border-dark dark:bg-surface-dark"
                    >
                      <button
                        type="button"
                        onClick={() => void openLocalFile(outPath)}
                        className="inline-flex items-center gap-1 font-medium text-ink hover:text-primary dark:text-ink-dark dark:hover:text-primary-dark"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        {basename(outPath)}
                      </button>
                      <button
                        type="button"
                        onClick={() => void revealLocalItem(outPath)}
                        className="pl-1 text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark"
                        aria-label={`Abrir carpeta de ${basename(outPath)}`}
                      >
                        <FolderOpen className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
