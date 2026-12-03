import { AlertTriangle, BarChart3, Check, Square } from "lucide-react";
import { useState } from "react";
import { ResultSummary } from "@/components/progress/ResultSummary";
import { StageTable } from "@/components/progress/StageTable";
import type { RunStatus } from "@/hooks/usePipelineRun";
import { formatDuration } from "@/lib/format";
import type { PipelineErrorPayload, PipelineResultData, PipelineRowState } from "@/types/pipeline.types";

interface RunProgressViewProps {
  status: RunStatus;
  rows: PipelineRowState[];
  description: string;
  completed: number;
  total: number;
  elapsedSec: number;
  result: PipelineResultData | null;
  error: PipelineErrorPayload | null;
  onCancel: () => void;
  onBackToStudio: () => void;
  onOpenLogs: () => void;
  onEditMarkdown?: () => void;
  onSendTelemetry?: () => Promise<void>;
}

export function RunProgressView({
  status,
  rows,
  description,
  completed,
  total,
  elapsedSec,
  result,
  error,
  onCancel,
  onBackToStudio,
  onOpenLogs,
  onEditMarkdown,
  onSendTelemetry,
}: RunProgressViewProps) {
  const [sendingStats, setSendingStats] = useState(false);
  const [statsSent, setStatsSent] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const pct = status === "done" ? 100 : Math.min(100, Math.round((completed / Math.max(1, total)) * 100));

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

  if (status === "idle") {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <p className="text-base font-semibold text-ink dark:text-ink-dark">No hay ningún proceso en curso</p>
        <p className="mt-1 text-sm text-ink-muted dark:text-ink-muted-dark">
          Añade tus audios y documentos en Estudio para generar apuntes o transcripciones.
        </p>
        <button
          type="button"
          onClick={onBackToStudio}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover dark:bg-primary-dark"
        >
          Ir a Estudio
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-6">
      <header className="rounded-lg border border-border bg-surface-elevated p-5 dark:border-border-dark dark:bg-surface-elevated-dark">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div aria-live="polite">
            <h2 className="text-base font-semibold text-ink dark:text-ink-dark">{description}</h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted dark:text-ink-muted-dark">
              {pct}% · Tiempo transcurrido: {formatDuration(elapsedSec)}
            </p>
          </div>

          {status === "running" ? (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 rounded-md border border-danger/40 px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Cancelar
            </button>
          ) : null}
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface dark:bg-surface-dark">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 dark:bg-primary-dark"
            style={{ width: `${pct}%` }}
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/8 p-4 text-sm text-ink dark:text-ink-dark"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-danger">
                {error.message} <span className="font-mono text-xs">({error.code})</span>
              </p>
              {error.fix ? <p className="mt-1 text-ink-muted dark:text-ink-muted-dark">{error.fix}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onBackToStudio}
                  className="rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
                >
                  Volver a Estudio
                </button>
                <button
                  type="button"
                  onClick={onOpenLogs}
                  className="rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
                >
                  Ver diagnóstico
                </button>
                {onSendTelemetry ? (
                  <button
                    type="button"
                    onClick={() => void handleSendStats()}
                    disabled={sendingStats || statsSent}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-hover disabled:opacity-60 dark:bg-primary-dark"
                  >
                    {statsSent ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />}
                    {statsSent ? "Estadísticas enviadas" : sendingStats ? "Enviando…" : "Enviar estadísticas anónimas"}
                  </button>
                ) : null}
              </div>
              {statsError ? <p className="mt-2 text-xs text-danger">{statsError}</p> : null}
            </div>
          </div>
        </div>
      ) : null}

      {result ? (
        <ResultSummary
          result={result}
          onNewClass={onBackToStudio}
          onEditMarkdown={onEditMarkdown}
          onSendTelemetry={onSendTelemetry}
        />
      ) : null}

      <StageTable rows={rows} />
    </div>
  );
}
