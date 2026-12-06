import { Activity, AlertTriangle, ChevronDown, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { PhaseStepper } from "@/components/progress/PhaseStepper";
import { ResultSummary } from "@/components/progress/ResultSummary";
import { StageTable } from "@/components/progress/StageTable";
import type { RunStatus } from "@/hooks/usePipelineRun";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/format";
import type { PipelineErrorPayload, PipelineResultData, PipelineRowState } from "@/types/pipeline.types";

interface RunProgressViewProps {
  status: RunStatus;
  rows: PipelineRowState[];
  description: string;
  completed: number;
  total: number;
  elapsedSec: number;
  estimatedTotalSec?: number;
  result: PipelineResultData | null;
  error: PipelineErrorPayload | null;
  onCancel: () => void;
  onBackToStudio: () => void;
  onOpenLogs: () => void;
  onEditMarkdown?: () => void;
  onPreview?: (paths: string[]) => void;
}

export function RunProgressView({
  status,
  rows,
  description,
  completed,
  total,
  elapsedSec,
  estimatedTotalSec,
  result,
  error,
  onCancel,
  onBackToStudio,
  onOpenLogs,
  onEditMarkdown,
  onPreview,
}: RunProgressViewProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    if (status === "error") {
      setDetailsOpen(true);
    } else if (status === "running" && elapsedSec <= 1) {
      setDetailsOpen(false);
    }
  }, [elapsedSec, status]);

  const pct = status === "done" ? 100 : Math.min(100, Math.round((completed / Math.max(1, total)) * 100));

  const remainingSec = (() => {
    if (status !== "running") return null;
    const fromPct = pct >= 15 && pct < 100 ? Math.max(0, Math.round((elapsedSec * (100 - pct)) / pct)) : null;
    const fromEst =
      estimatedTotalSec && estimatedTotalSec > 0 ? Math.max(0, Math.round(estimatedTotalSec - elapsedSec)) : null;
    if (fromPct !== null && fromEst !== null) {
      return Math.round(fromPct * 0.6 + fromEst * 0.4);
    }
    return fromPct ?? fromEst;
  })();

  if (status === "idle") {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary dark:bg-primary-dark/15 dark:text-primary-dark">
          <Activity className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-base font-semibold text-ink dark:text-ink-dark">No hay ningún proceso en curso</p>
        <p className="mt-1 max-w-md text-sm text-ink-muted dark:text-ink-muted-dark">
          Añade tus audios y documentos en Estudio para seguir aquí cada fase en tiempo real.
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
              {remainingSec !== null ? ` · Restante aprox.: ~${formatDuration(remainingSec)}` : ""}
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

      <PhaseStepper status={status} rows={rows} description={description} />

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
                  Ver diagnóstico / Reportar fallo
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {result ? (
        <ResultSummary
          result={result}
          onNewClass={onBackToStudio}
          onEditMarkdown={onEditMarkdown}
          onPreview={onPreview}
        />
      ) : null}

      {rows.length > 0 ? (
        <section className="rounded-lg border border-border bg-surface-elevated dark:border-border-dark dark:bg-surface-elevated-dark">
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            aria-expanded={detailsOpen}
            className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark"
          >
            <span>Detalle técnico por bloque ({rows.length})</span>
            <ChevronDown
              className={cn("h-4 w-4 transition-transform", detailsOpen && "rotate-180")}
              aria-hidden="true"
            />
          </button>
          {detailsOpen ? (
            <div className="border-t border-border dark:border-border-dark">
              <StageTable rows={rows} />
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
