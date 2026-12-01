import { Check, Copy, ExternalLink, FileCheck2, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { openLocalFile } from "@/services/engine.api";
import type { ErrorLogPayload } from "@/types/pipeline.types";

interface ErrorLogViewProps {
  log: ErrorLogPayload;
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onClear: () => Promise<void>;
}

export function ErrorLogView({ log, loading, error, onRefresh, onClear }: ErrorLogViewProps) {
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (preRef.current) {
      preRef.current.scrollTop = preRef.current.scrollHeight;
    }
  }, [log.content]);

  const handleCopy = async () => {
    if (!log.content) return;
    await navigator.clipboard.writeText(log.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const formattedDate =
    log.updatedAtMs !== null
      ? new Date(log.updatedAtMs).toLocaleString("es-ES", {
          dateStyle: "short",
          timeStyle: "medium",
        })
      : null;

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-4 p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold tracking-tight text-ink dark:text-ink-dark">Registro de errores</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/12 px-2 py-0.5 text-xs font-medium text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" aria-hidden="true" />
              En vivo
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono text-xs text-ink-muted dark:text-ink-muted-dark">
            {log.path || "%LOCALAPPDATA%\\Clase2PDF\\last_error.log"}
            {formattedDate ? ` · Actualizado: ${formattedDate}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={!log.content}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface disabled:opacity-45 dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
          {log.exists && log.path ? (
            <button
              type="button"
              onClick={() => void openLocalFile(log.path)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Abrir archivo
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void onClear()}
            disabled={!log.exists}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10 disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Limpiar
          </button>
        </div>
      </header>

      {error ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/8 px-3.5 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-ink-muted dark:text-ink-muted-dark">Leyendo registro…</p>
      ) : !log.exists || !log.content.trim() ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-elevated px-6 py-12 text-center dark:border-border-dark dark:bg-surface-elevated-dark">
          <FileCheck2 className="mb-3 h-7 w-7 text-success" aria-hidden="true" />
          <p className="text-base font-semibold text-ink dark:text-ink-dark">Sin errores registrados</p>
          <p className="mt-1 max-w-md text-sm text-ink-muted dark:text-ink-muted-dark">
            Si el motor encuentra algún fallo inesperado, la traza aparecerá aquí automáticamente en tiempo real.
          </p>
        </div>
      ) : (
        <pre
          ref={preRef}
          className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-surface-elevated p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-ink select-text dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
        >
          {log.content}
        </pre>
      )}
    </div>
  );
}
