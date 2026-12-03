import { BarChart3, Check, CheckCircle2, ExternalLink, FileEdit, FolderOpen, RotateCcw } from "lucide-react";
import { useState } from "react";
import { basename, formatBytes, formatDuration } from "@/lib/format";
import { openLocalFile, revealLocalItem } from "@/services/engine.api";
import type { PipelineResultData } from "@/types/pipeline.types";

interface ResultSummaryProps {
  result: PipelineResultData;
  onNewClass: () => void;
  onEditMarkdown?: () => void;
  onSendTelemetry?: () => Promise<void>;
}

export function ResultSummary({ result, onNewClass, onEditMarkdown, onSendTelemetry }: ResultSummaryProps) {
  const outputs = result.outputs && result.outputs.length > 0 ? result.outputs : result.pdfs;
  const [sendingStats, setSendingStats] = useState(false);
  const [statsSent, setStatsSent] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

  const handleSendStats = async () => {
    if (!onSendTelemetry || sendingStats || statsSent) return;
    setSendingStats(true);
    setStatsError(null);
    try {
      await onSendTelemetry();
      setStatsSent(true);
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : String(err));
    } finally {
      setSendingStats(false);
    }
  };

  return (
    <section className="rounded-lg border border-success/30 bg-surface-elevated p-5 dark:bg-surface-elevated-dark">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-ink dark:text-ink-dark">
              {outputs.length > 1 ? `${outputs.length} archivos generados` : "Archivo generado correctamente"}
            </h3>
            <p className="mt-0.5 text-sm tabular-nums text-ink-muted dark:text-ink-muted-dark">
              {result.audios} {result.audios === 1 ? "audio" : "audios"} ({formatDuration(result.audio_duration_sec)}) ·{" "}
              {result.chunks} {result.chunks === 1 ? "bloque" : "bloques"} · {formatBytes(result.size_bytes)} ·{" "}
              {formatDuration(result.elapsed_sec)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSendTelemetry ? (
            <button
              type="button"
              onClick={() => void handleSendStats()}
              disabled={sendingStats || statsSent}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-primary disabled:opacity-65 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
              title="Envía tiempos y métricas anónimas (sin archivos ni claves)"
            >
              {statsSent ? (
                <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              ) : (
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {statsSent ? "Estadísticas enviadas" : sendingStats ? "Enviando…" : "Enviar estadísticas anónimas"}
            </button>
          ) : null}
          {result.markdowns && result.markdowns.length > 0 && onEditMarkdown ? (
            <button
              type="button"
              onClick={onEditMarkdown}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-primary dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
            >
              <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
              Editar Markdown
            </button>
          ) : null}
          <button
            type="button"
            onClick={onNewClass}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-border/40 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Nueva clase
          </button>
        </div>
      </div>
      {statsError ? <p className="mt-2 text-xs text-danger">{statsError}</p> : null}

      <ul className="mt-4 divide-y divide-border rounded-md border border-border dark:divide-border-dark dark:border-border-dark">
        {outputs.map((outPath) => {
          const ext = basename(outPath).split(".").pop()?.toUpperCase() || "FILE";
          return (
            <li key={outPath} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="rounded-sm border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark">
                    {ext}
                  </span>
                  <p className="truncate text-sm font-medium text-ink dark:text-ink-dark">{basename(outPath)}</p>
                </div>
                <p className="truncate font-mono text-xs text-ink-muted dark:text-ink-muted-dark">{outPath}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void revealLocalItem(outPath)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-border/40 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
                >
                  <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  Abrir carpeta
                </button>
                <button
                  type="button"
                  onClick={() => void openLocalFile(outPath)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-hover dark:bg-primary-dark"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Abrir
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
