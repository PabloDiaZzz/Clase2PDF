import { ExternalLink, FileEdit, FolderOpen, History, Trash2 } from "lucide-react";
import { basename, formatDuration } from "@/lib/format";
import { openLocalFile, revealLocalItem } from "@/services/engine.api";
import type { HistoryEntry } from "@/types/pipeline.types";

interface HistoryViewProps {
  entries: HistoryEntry[];
  loading: boolean;
  onEditMarkdown: (entry: HistoryEntry) => void;
  onDelete: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
}

export function HistoryView({
  entries,
  loading,
  onEditMarkdown,
  onDelete,
  onClearAll,
}: HistoryViewProps) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink dark:text-ink-dark">Historial de clases</h2>
          <p className="text-sm text-ink-muted dark:text-ink-muted-dark">
            Accede rápido a los archivos generados o re-edita los apuntes para exportarlos en otro formato.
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

      {loading ? (
        <p className="text-sm text-ink-muted dark:text-ink-muted-dark">Cargando historial…</p>
      ) : entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-elevated px-6 py-12 text-center dark:border-border-dark dark:bg-surface-elevated-dark">
          <History className="mb-3 h-7 w-7 text-primary dark:text-primary-dark" aria-hidden="true" />
          <p className="text-base font-semibold text-ink dark:text-ink-dark">Aún no hay clases registradas</p>
          <p className="mt-1 max-w-md text-sm text-ink-muted dark:text-ink-muted-dark">
            Cada clase que proceses se guardará aquí automáticamente con enlaces directos a sus archivos.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {entries.map((entry) => {
            const when = new Date(entry.createdAtMs).toLocaleString("es-ES", {
              dateStyle: "short",
              timeStyle: "short",
            });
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

                  <div className="flex items-center gap-2">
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
                    <li key={outPath} className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs dark:border-border-dark dark:bg-surface-dark">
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
