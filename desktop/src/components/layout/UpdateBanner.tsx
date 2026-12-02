import { Download, RefreshCw } from "lucide-react";
import type { UpdateStatus } from "@/hooks/useUpdater";

interface UpdateBannerProps {
  status: UpdateStatus;
  version: string | null;
  progress: number;
  error: string | null;
  onRetry: () => void;
}

export function UpdateBanner({ status, version, progress, error, onRetry }: UpdateBannerProps) {
  if (status === "idle") return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="mandatory-update-title"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-lg border border-border bg-surface-elevated p-6 shadow-xl dark:border-border-dark dark:bg-surface-elevated-dark">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary dark:bg-primary-dark/20 dark:text-primary-dark">
            <Download className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="mandatory-update-title" className="text-base font-bold text-ink dark:text-ink-dark">
              Actualización obligatoria {version ? `(v${version})` : ""}
            </h2>
            <p className="text-xs text-ink-muted dark:text-ink-muted-dark">
              Es necesario actualizar para continuar usando Clase2PDF.
            </p>
          </div>
        </div>

        {status === "error" ? (
          <div className="mt-4">
            <p className="rounded-md border border-danger/40 bg-danger/8 px-3 py-2 text-xs text-danger">
              {error || "Error descargando la actualización. Comprueba tu conexión a Internet."}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover dark:bg-primary-dark"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reintentar actualización
            </button>
          </div>
        ) : (
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between text-xs text-ink-muted dark:text-ink-muted-dark">
              <span>
                {status === "ready"
                  ? "Instalando y reiniciando…"
                  : "Descargando e instalando nueva versión…"}
              </span>
              <span className="font-mono tabular-nums">{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface dark:bg-surface-dark">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-200 dark:bg-primary-dark"
                style={{ width: `${progress}%` }}
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
