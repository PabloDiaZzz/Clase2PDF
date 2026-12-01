import { AlertCircle, CheckCircle2, Circle, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import type { PipelineRowState } from "@/types/pipeline.types";

interface StageTableProps {
  rows: PipelineRowState[];
}

function StatusIcon({ status }: { status: string }) {
  const lower = status.toLowerCase();
  if (lower.includes("listo") || status.includes("✓")) {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />;
  }
  if (lower.includes("error") || status.includes("✗")) {
    return <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />;
  }
  if (lower.includes("pendiente") || status.includes("○")) {
    return <Circle className="h-4 w-4 shrink-0 text-ink-muted/60 dark:text-ink-muted-dark/60" aria-hidden="true" />;
  }
  return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary dark:text-primary-dark" aria-hidden="true" />;
}

export function StageTable({ rows }: StageTableProps) {
  if (rows.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface-elevated dark:border-border-dark dark:bg-surface-elevated-dark">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-surface text-xs font-medium text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark">
            <th className="px-4 py-2.5">Fase</th>
            <th className="px-4 py-2.5">Estado</th>
            <th className="px-4 py-2.5">Detalle</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border dark:divide-border-dark">
          {rows.map((row) => {
            const cleanStatus = row.status.replace(/^[✓✗○]\s*/, "");
            const isError = row.status.toLowerCase().includes("error") || row.status.includes("✗");
            return (
              <tr key={row.key}>
                <td className="px-4 py-2.5 font-medium text-ink dark:text-ink-dark">{row.label}</td>
                <td className="px-4 py-2.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-2 font-medium",
                      isError ? "text-danger" : "text-ink dark:text-ink-dark",
                    )}
                  >
                    <StatusIcon status={row.status} />
                    <span>{cleanStatus}</span>
                  </span>
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-ink-muted dark:text-ink-muted-dark">
                  {row.detail || "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
