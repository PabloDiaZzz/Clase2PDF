import { UploadCloud } from "lucide-react";

interface DropOverlayProps {
  visible: boolean;
}

export function DropOverlay({ visible }: DropOverlayProps) {
  if (!visible) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-surface/85 p-6 backdrop-blur-[2px] dark:bg-surface-dark/85"
    >
      <div className="flex w-full max-w-lg flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary bg-surface-elevated px-8 py-12 text-center shadow-lg dark:border-primary-dark dark:bg-surface-elevated-dark">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/12 text-primary dark:bg-primary-dark/15 dark:text-primary-dark">
          <UploadCloud className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-base font-semibold text-ink dark:text-ink-dark">
          Suelta aquí tus audios o documentos de clase
        </p>
        <p className="mt-1 text-xs text-ink-muted dark:text-ink-muted-dark">
          Se ordenarán automáticamente de forma natural y se añadirán al lote actual.
        </p>
      </div>
    </div>
  );
}
