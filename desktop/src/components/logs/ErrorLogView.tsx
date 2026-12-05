import { BarChart3, Check, Copy, ExternalLink, FileCheck2, RefreshCw, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { cn } from "@/lib/cn";
import { openLocalFile } from "@/services/engine.api";
import { sendAnonymousTelemetry } from "@/services/telemetry.api";
import type { ErrorLogPayload } from "@/types/pipeline.types";

interface ErrorLogViewProps {
  log: ErrorLogPayload;
  sessionLog: ErrorLogPayload;
  loading: boolean;
  error: string | null;
  appVersion: string;
  lastTelemetry?: Record<string, unknown>;
  onRefresh: () => Promise<void>;
  onClear: () => Promise<void>;
  onClearSession: () => Promise<void>;
}

export function ErrorLogView({
  log,
  sessionLog,
  loading,
  error,
  appVersion,
  lastTelemetry,
  onRefresh,
  onClear,
  onClearSession,
}: ErrorLogViewProps) {
  const [tab, setTab] = useState<"session" | "errors">("session");
  const [copied, setCopied] = useState(false);
  const [userNote, setUserNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sentId, setSentId] = useState<number | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const preRef = useRef<HTMLPreElement>(null);

  const hasErr = log.exists && log.content.trim().length > 0;
  const activeLog = tab === "session" ? sessionLog : log;

  useEffect(() => {
    if (preRef.current) {
      preRef.current.scrollTop = preRef.current.scrollHeight;
    }
  }, [activeLog.content, tab]);

  const handleCopy = async () => {
    if (!activeLog.content) return;
    await navigator.clipboard.writeText(activeLog.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSendTelemetry = async () => {
    setSending(true);
    setSendError(null);
    setSentId(null);
    try {
      const combinedLog = [
        sessionLog.content.trim(),
        hasErr ? `\n--- last_error.log ---\n${log.content.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      const res = await sendAnonymousTelemetry({
        version: appVersion,
        hasError: hasErr,
        summary: {
          ...(lastTelemetry ?? {}),
          hasErrorLog: hasErr,
          sessionLines: sessionLog.content ? sessionLog.content.trim().split("\n").length : 0,
        },
        sessionLog: combinedLog,
        userNote,
      });
      setSentId(res.id ?? 0);
      setUserNote("");
    } catch (err) {
      setSendError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };

  const formattedDate =
    activeLog.updatedAtMs !== null
      ? new Date(activeLog.updatedAtMs).toLocaleString("es-ES", {
          dateStyle: "short",
          timeStyle: "medium",
        })
      : null;

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-4 p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold tracking-tight text-ink dark:text-ink-dark">Registro y diagnóstico</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/12 px-2 py-0.5 text-xs font-medium text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" aria-hidden="true" />
              En vivo
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono text-xs text-ink-muted dark:text-ink-muted-dark">
            {activeLog.path || "%LOCALAPPDATA%\\Clase2PDF\\session.log"}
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
            disabled={!activeLog.content}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface disabled:opacity-45 dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
          {activeLog.exists && activeLog.path ? (
            <button
              type="button"
              onClick={() => void openLocalFile(activeLog.path)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Abrir archivo
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void (tab === "session" ? onClearSession() : onClear())}
            disabled={!activeLog.exists}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10 disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Limpiar
          </button>
        </div>
      </header>

      <section className="rounded-lg border border-border bg-surface-elevated p-3.5 dark:border-border-dark dark:bg-surface-elevated-dark">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary dark:text-primary-dark" aria-hidden="true" />
            <span className="text-xs font-semibold text-ink dark:text-ink-dark">
              Reportar fallo o resultado inesperado
            </span>
            <InfoTip
              label="Reportar fallo"
              align="left"
              what="Los errores técnicos se envían automáticamente. Usa este botón cuando la ejecución termine sin error pero el resultado no sea el esperado (sin nombres de archivos, apuntes, rutas de usuario ni claves API)."
              when="Describe qué ocurrió (ej. faltó un audio, mezcló asignaturas o salió en otro modo) y pulsa Reportar fallo."
            />
          </div>
          {sentId !== null ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Fallo reportado{sentId > 0 ? ` (#${sentId})` : ""}
            </span>
          ) : null}
        </div>

        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={userNote}
            onChange={(e) => setUserNote(e.target.value)}
            placeholder="Describe qué no salió como esperabas (ej.: 'no transcribió el audio nuevo')…"
            className="flex-1 rounded-md border border-border bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted/70 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-ink-muted-dark/70"
          />
          <button
            type="button"
            onClick={() => void handleSendTelemetry()}
            disabled={sending || (!sessionLog.content.trim() && !hasErr)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-45 dark:bg-primary-dark"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {sending ? "Enviando…" : "Reportar fallo"}
          </button>
        </div>

        {sendError ? <p className="mt-1.5 text-xs text-danger">{sendError}</p> : null}
      </section>

      <div className="flex items-center gap-2 border-b border-border dark:border-border-dark">
        <button
          type="button"
          onClick={() => setTab("session")}
          className={cn(
            "border-b-2 px-3 py-2 text-xs font-semibold transition-colors",
            tab === "session"
              ? "border-primary text-primary dark:border-primary-dark dark:text-primary-dark"
              : "border-transparent text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark",
          )}
        >
          Log de sesión (anónimo)
        </button>
        <button
          type="button"
          onClick={() => setTab("errors")}
          className={cn(
            "inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors",
            tab === "errors"
              ? "border-primary text-primary dark:border-primary-dark dark:text-primary-dark"
              : "border-transparent text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark",
          )}
        >
          Errores de esta sesión
          {hasErr ? <span className="h-2 w-2 rounded-full bg-danger" aria-hidden="true" /> : null}
        </button>
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/8 px-3.5 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-ink-muted dark:text-ink-muted-dark">Leyendo registro…</p>
      ) : !activeLog.exists || !activeLog.content.trim() ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-elevated px-6 py-12 text-center dark:border-border-dark dark:bg-surface-elevated-dark">
          <FileCheck2 className="mb-3 h-7 w-7 text-success" aria-hidden="true" />
          <p className="text-base font-semibold text-ink dark:text-ink-dark">
            {tab === "errors" ? "Sin errores en esta sesión" : "Log de sesión vacío"}
          </p>
          <p className="mt-1 max-w-md text-sm text-ink-muted dark:text-ink-muted-dark">
            {tab === "errors"
              ? "Al abrir la app se limpia el indicador de sesiones anteriores. Solo verás fallos nuevos aquí."
              : "Cada vez que reinicias Clase2PDF el log empieza limpio y registra tiempos, bloques, modelos y APIs."}
          </p>
        </div>
      ) : (
        <pre
          ref={preRef}
          className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-surface-elevated p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-ink select-text dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
        >
          {activeLog.content}
        </pre>
      )}
    </div>
  );
}
