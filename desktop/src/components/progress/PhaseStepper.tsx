import { AlertCircle, Check, Circle, Loader2 } from "lucide-react";
import type { RunStatus } from "@/hooks/usePipelineRun";
import { cn } from "@/lib/cn";
import type { PipelineRowState } from "@/types/pipeline.types";

interface PhaseStepperProps {
  status: RunStatus;
  rows: PipelineRowState[];
  description: string;
}

type PhaseState = "pending" | "active" | "done" | "error";

function rowState(row: PipelineRowState): PhaseState {
  const lower = row.status.toLowerCase();
  if (lower.includes("error") || row.status.includes("✗")) return "error";
  if (lower.includes("listo") || row.status.includes("✓")) return "done";
  if (lower.includes("pendiente") || row.status.includes("○")) return "pending";
  return "active";
}

function summarizeGroup(groupRows: PipelineRowState[]): { state: PhaseState; sub?: string } {
  if (groupRows.length === 0) return { state: "pending" };
  const states = groupRows.map(rowState);
  if (states.includes("error")) return { state: "error" };
  const doneCount = states.filter((s) => s === "done").length;
  if (doneCount === groupRows.length) {
    return {
      state: "done",
      sub: groupRows.length > 1 ? `${doneCount}/${groupRows.length}` : undefined,
    };
  }
  if (states.includes("active") || doneCount > 0) {
    return {
      state: "active",
      sub: groupRows.length > 1 ? `${doneCount}/${groupRows.length}` : undefined,
    };
  }
  return { state: "pending" };
}

export function PhaseStepper({ status, rows, description }: PhaseStepperProps) {
  const audioRows = rows.filter((r) => r.key.startsWith("audio_"));
  const txRows = rows.filter((r) => r.key.startsWith("tx_"));
  const triageRows = rows.filter((r) => r.key === "vocab" || r.key === "triage");
  const synthRows = rows.filter((r) => r.key === "review");
  const exportRows = rows.filter((r) => r.key === "pdf");

  const descLower = description.toLowerCase();
  const audioSummary = summarizeGroup(audioRows);
  const txSummary = summarizeGroup(txRows);
  const triageSummary = summarizeGroup(triageRows);
  const synthSummary = summarizeGroup(synthRows);
  const exportSummary = summarizeGroup(exportRows);

  if (audioSummary.state === "pending" && descLower.includes("ffmpeg")) {
    audioSummary.state = "active";
    audioSummary.sub = "Descargando";
  }

  const rawPhases: Array<{ id: string; label: string; state: PhaseState; sub?: string }> = [
    { id: "audio", label: "Audio", ...audioSummary },
    { id: "tx", label: "Transcripción", ...txSummary },
    { id: "triage", label: "Triaje", ...triageSummary },
    { id: "synth", label: "Síntesis", ...synthSummary },
    { id: "export", label: "Exportación", ...exportSummary },
  ];

  // If the overall run is done, mark all steps done; if a later phase is active/done, mark earlier empty steps done.
  const firstActiveOrDoneFromRight = (() => {
    for (let i = rawPhases.length - 1; i >= 0; i -= 1) {
      if (rawPhases[i].state === "active" || rawPhases[i].state === "done") return i;
    }
    return -1;
  })();

  const phases = rawPhases.map((phase, idx) => {
    let state = phase.state;
    if (status === "done") {
      state = "done";
    } else if (state === "pending" && idx < firstActiveOrDoneFromRight) {
      state = "done";
    } else if (status === "error" && state === "active") {
      state = "error";
    }
    return { ...phase, state };
  });

  return (
    <ol
      aria-label="Fases del proceso"
      className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-surface-elevated p-3 sm:grid-cols-5 dark:border-border-dark dark:bg-surface-elevated-dark"
    >
      {phases.map((p, idx) => (
        <li
          key={p.id}
          className={cn(
            "flex items-center gap-2 rounded-md px-2.5 py-2",
            p.state === "active" && "bg-primary/8 dark:bg-primary-dark/12",
            p.state === "error" && "bg-danger/8",
          )}
        >
          <span
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
              p.state === "done" && "bg-success text-white",
              p.state === "active" && "bg-primary/15 text-primary dark:bg-primary-dark/20 dark:text-primary-dark",
              p.state === "error" && "bg-danger text-white",
              p.state === "pending" &&
                "border border-border bg-surface text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark",
            )}
          >
            {p.state === "done" ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : p.state === "active" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : p.state === "error" ? (
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Circle className="h-3 w-3 opacity-60" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink dark:text-ink-dark">
              {idx + 1}. {p.label}
            </p>
            <p className="truncate font-mono text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
              {p.sub ??
                (p.state === "done"
                  ? "Listo"
                  : p.state === "active"
                    ? "En curso"
                    : p.state === "error"
                      ? "Error"
                      : "Pendiente")}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
