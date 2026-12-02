import { AlertCircle, CheckCircle2, Clock, Loader2, Play, Trash2, X } from "lucide-react";
import { InfoTip } from "@/components/ui/InfoTip";
import type { QueuedJob } from "@/types/pipeline.types";

interface QueuePanelProps {
  jobs: QueuedJob[];
  queueRunning: boolean;
  isBusy: boolean;
  onRunQueue: () => void;
  onRemoveJob: (id: string) => void;
  onClearFinished: () => void;
}

export function QueuePanel({
  jobs,
  queueRunning,
  isBusy,
  onRunQueue,
  onRemoveJob,
  onClearFinished,
}: QueuePanelProps) {
  if (jobs.length === 0) return null;

  const pendingCount = jobs.filter((j) => j.status === "pending").length;
  const finishedCount = jobs.filter((j) => j.status === "done" || j.status === "error").length;

  return (
    <section className="rounded-lg border border-border bg-surface-elevated dark:border-border-dark dark:bg-surface-elevated-dark">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5 dark:border-border-dark">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-ink dark:text-ink-dark">
            Cola de clases ({jobs.length})
          </h3>
          <InfoTip
            label="Cola de clases"
            align="left"
            what="Permite encadenar varias carpetas o lotes con configuraciones distintas para procesarlos uno tras otro."
            when="Úsalo cuando tengas 2 o 3 clases grabadas y quieras dejarlas procesando seguidas."
          />
        </div>

        <div className="flex items-center gap-2">
          {finishedCount > 0 ? (
            <button
              type="button"
              onClick={onClearFinished}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Limpiar terminados
            </button>
          ) : null}
          {pendingCount > 0 ? (
            <button
              type="button"
              onClick={onRunQueue}
              disabled={queueRunning || isBusy}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1 text-xs font-medium text-white hover:bg-primary-hover disabled:opacity-45 dark:bg-primary-dark"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              {queueRunning ? "Ejecutando cola…" : `Ejecutar cola (${pendingCount})`}
            </button>
          ) : null}
        </div>
      </header>

      <ul className="divide-y divide-border dark:divide-border-dark">
        {jobs.map((job) => (
          <li key={job.id} className="flex items-center justify-between gap-3 px-4 py-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              {job.status === "running" ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary dark:text-primary-dark" aria-hidden="true" />
              ) : job.status === "done" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
              ) : job.status === "error" ? (
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" />
              ) : (
                <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted dark:text-ink-muted-dark" aria-hidden="true" />
              )}
              <span className="truncate font-medium text-ink dark:text-ink-dark">{job.label}</span>
              <span className="font-mono text-[11px] text-ink-muted dark:text-ink-muted-dark">
                ({job.config.audios.length} audios · {job.config.formats.join("+")})
              </span>
              {job.error ? <span className="truncate text-danger">— {job.error}</span> : null}
            </div>

            {job.status !== "running" ? (
              <button
                type="button"
                onClick={() => onRemoveJob(job.id)}
                className="rounded-sm p-1 text-ink-muted hover:text-danger dark:text-ink-muted-dark"
                aria-label={`Quitar ${job.label} de la cola`}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
