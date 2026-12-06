import { ListPlus, Play } from "lucide-react";
import { InfoTip } from "@/components/ui/InfoTip";
import { formatDuration } from "@/lib/format";
import type { AudioEstimate } from "@/types/pipeline.types";

interface ActionFooterProps {
  audioCount: number;
  docCount: number;
  keyCount: number;
  isRunning: boolean;
  estimate: AudioEstimate | null;
  estimating: boolean;
  onStart: () => void;
  onEnqueue: () => void;
  onGoToKeys: () => void;
}

export function ActionFooter({
  audioCount,
  docCount,
  keyCount,
  isRunning,
  estimate,
  estimating,
  onStart,
  onEnqueue,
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
        {audioCount > 0 && (estimating || estimate) ? (
          <span className="inline-flex items-center gap-1 rounded-sm border border-border bg-surface px-2 py-0.5 font-mono text-xs tabular-nums dark:border-border-dark dark:bg-surface-dark">
            {estimating && !estimate ? (
              "Calculando duración…"
            ) : estimate && estimate.totalDurationSec > 0 ? (
              <>
                {formatDuration(estimate.totalDurationSec)} · {estimate.estimatedChunks}{" "}
                {estimate.estimatedChunks === 1 ? "bloque" : "bloques"} · ~{estimate.estimatedMinutes} min
                <InfoTip
                  label="Estimación previa"
                  align="left"
                  what="Duración total medida con ffprobe, bloques estimados y tiempo aproximado según tus claves API activas."
                  when="Orientativo antes de empezar: puedes bajar los minutos por bloque o añadir más claves para acelerar."
                />
              </>
            ) : null}
          </span>
        ) : null}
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

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onEnqueue}
          disabled={missingKeys || missingAudios}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-45 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
          title="Añade esta carpeta a la cola para procesar varias clases seguidas"
        >
          <ListPlus className="h-4 w-4" aria-hidden="true" />
          Añadir a la cola
        </button>
        <button
          type="button"
          onClick={onStart}
          disabled={disabled}
          title="Procesar clase (Ctrl+Enter)"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45 dark:bg-primary-dark"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>Procesar clase</span>
          <kbd className="hidden rounded-sm bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white/90 sm:inline">
            Ctrl+Enter
          </kbd>
        </button>
      </div>
    </footer>
  );
}
