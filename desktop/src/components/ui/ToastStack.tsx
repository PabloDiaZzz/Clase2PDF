import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ToastItem } from "@/hooks/useToast";

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const TONE_CLASSES: Record<ToastItem["tone"], string> = {
  info: "border-border bg-surface-elevated text-ink dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark",
  success: "border-success/40 bg-surface-elevated text-ink dark:bg-surface-elevated-dark dark:text-ink-dark",
  warning: "border-warning/40 bg-surface-elevated text-ink dark:bg-surface-elevated-dark dark:text-ink-dark",
  error: "border-danger/40 bg-surface-elevated text-ink dark:bg-surface-elevated-dark dark:text-ink-dark",
};

function ToastIcon({ tone }: { tone: ToastItem["tone"] }) {
  if (tone === "success") return <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />;
  if (tone === "warning") return <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />;
  if (tone === "error") return <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />;
  return <Info className="h-4 w-4 shrink-0 text-primary dark:text-primary-dark" aria-hidden="true" />;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-5 bottom-16 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            "pointer-events-auto flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-md",
            TONE_CLASSES[toast.tone],
          )}
        >
          <ToastIcon tone={toast.tone} />
          <span className="min-w-0 flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="rounded-sm p-0.5 text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark"
            aria-label="Cerrar notificación"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
