import { Play } from "lucide-react";

interface ActionFooterProps {
  audioCount: number;
  docCount: number;
  keyCount: number;
  isRunning: boolean;
  onStart: () => void;
  onGoToKeys: () => void;
}

export function ActionFooter({
  audioCount,
  docCount,
  keyCount,
  isRunning,
  onStart,
  onGoToKeys,
}: ActionFooterProps) {
  const missingKeys = keyCount === 0;
  const missingAudios = audioCount === 0;
  const disabled = isRunning || missingKeys || missingAudios;

  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-elevated px-5 py-3 dark:border-border-dark dark:bg-surface-elevated-dark">
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted dark:text-ink-muted-dark">
        <span className="tabular-nums">
          {audioCount} {audioCount === 1 ? "audio" : "audios"} · {docCount}{" "}
          {docCount === 1 ? "documento" : "documentos"} · {keyCount}{" "}
          {keyCount === 1 ? "clave API" : "claves API"}
        </span>
        {missingKeys ? (
          <button
            type="button"
            onClick={onGoToKeys}
            className="text-xs font-medium text-warning hover:underline"
          >
            Añade una clave API para empezar
          </button>
        ) : missingAudios ? (
          <span className="text-xs text-ink-muted dark:text-ink-muted-dark">
            Añade al menos un audio de clase
          </span>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onStart}
        disabled={disabled}
        className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45 dark:bg-primary-dark"
      >
        <Play className="h-4 w-4" aria-hidden="true" />
        Procesar clase
      </button>
    </footer>
  );
}
