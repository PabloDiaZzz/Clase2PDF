import { Download, X } from "lucide-react";
import type { UpdateStatus } from "@/hooks/useUpdater";

interface UpdateBannerProps {
  status: UpdateStatus;
  version: string | null;
  progress: number;
  dismissed: boolean;
  onInstall: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({
  status,
  version,
  progress,
  dismissed,
  onInstall,
  onDismiss,
}: UpdateBannerProps) {
  if (dismissed || status === "idle") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-primary/8 px-4 py-2 text-sm dark:border-border-dark dark:bg-primary-dark/15"
    >
      <div className="flex items-center gap-2 text-ink dark:text-ink-dark">
        <Download className="h-4 w-4 shrink-0 text-primary dark:text-primary-dark" aria-hidden="true" />
        {status === "downloading" ? (
          <span className="tabular-nums">Descargando actualización v{version} ({progress}%)…</span>
        ) : status === "error" ? (
          <span>No se pudo instalar la actualización automáticamente.</span>
        ) : (
          <span>Nueva versión disponible: Clase2PDF v{version}</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {status === "available" || status === "error" ? (
          <button
            type="button"
            onClick={onInstall}
            className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-primary-hover dark:bg-primary-dark"
          >
            Actualizar y reiniciar
          </button>
        ) : null}
        {status !== "downloading" ? (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-md p-1 text-ink-muted hover:bg-surface hover:text-ink dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark"
            aria-label="Cerrar aviso de actualización"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
