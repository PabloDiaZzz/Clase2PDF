import { ExternalLink, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { openExternalUrl } from "@/services/engine.api";

interface AddKeyModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (key: string, verify: boolean) => Promise<void>;
}

export function AddKeyModal({ open, onClose, onSave }: AddKeyModalProps) {
  const [rawKey, setRawKey] = useState("");
  const [verify, setVerify] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const cleaned = rawKey.trim();
    if (!cleaned) {
      setError("Introduce una clave de API válida.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSave(cleaned, verify);
      setRawKey("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-key-title"
    >
      <div className="w-full max-w-md rounded-lg border border-border bg-surface-elevated p-5 shadow-lg dark:border-border-dark dark:bg-surface-elevated-dark">
        <div className="flex items-center justify-between">
          <h2 id="add-key-title" className="text-base font-semibold text-ink dark:text-ink-dark">
            Añadir clave de Gemini API
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-ink-muted hover:bg-surface dark:text-ink-muted-dark dark:hover:bg-surface-dark"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1.5 text-sm text-ink-muted dark:text-ink-muted-dark">
          La clave se cifra localmente en Windows (DPAPI) y nunca se guarda en texto plano.
        </p>

        <div className="mt-3 rounded-md border border-border bg-surface p-3 dark:border-border-dark dark:bg-surface-dark">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink dark:text-ink-dark">
              Cómo conseguir tu clave en 30 segundos:
            </span>
            <button
              type="button"
              onClick={() => void openExternalUrl("https://aistudio.google.com/apikey")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline dark:text-primary-dark"
            >
              Abrir Google AI Studio
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-ink-muted dark:text-ink-muted-dark">
            <li>Entra al enlace e inicia sesión con tu cuenta de Google.</li>
            <li>Pulsa <strong className="font-medium text-ink dark:text-ink-dark">Create API key</strong> (arriba a la derecha).</li>
            <li>Elige un proyecto (o crea uno nuevo si vas a añadir más claves).</li>
            <li>Copia la clave (<code className="font-mono">AIza…</code>) y pégala abajo.</li>
          </ol>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 flex flex-col gap-3">
          <div>
            <div className="mb-1 flex items-center gap-1.5">
              <label htmlFor="api-key-input" className="text-xs font-medium text-ink dark:text-ink-dark">
                Clave API
              </label>
              <InfoTip
                label="Clave API"
                align="left"
                what="Token personal de Google AI Studio. Puedes añadir varias claves de proyectos distintos para evitar límites 429."
                when="Pega aquí cada clave nueva que quieras sumar al pool."
              />
            </div>
            <input
              id="api-key-input"
              type="password"
              autoFocus
              value={rawKey}
              onChange={(e) => setRawKey(e.target.value)}
              placeholder="AIza… o AQ.…"
              className="w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-sm text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-ink-muted dark:text-ink-muted-dark">
            <input
              id="verify-key-checkbox"
              type="checkbox"
              checked={verify}
              onChange={(e) => setVerify(e.target.checked)}
              className="h-4 w-4 cursor-pointer accent-primary"
            />
            <label htmlFor="verify-key-checkbox" className="cursor-pointer">
              Verificar conexión online antes de guardar
            </label>
            <InfoTip
              label="Verificar clave online"
              align="left"
              what="Hace una petición mínima de prueba a Gemini para confirmar que la clave funciona."
              when="Déjalo marcado salvo que estés sin conexión o quieras guardarla igual."
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {error}
            </p>
          ) : null}

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border px-3.5 py-1.5 text-sm font-medium text-ink hover:bg-surface dark:border-border-dark dark:text-ink-dark dark:hover:bg-surface-dark"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 dark:bg-primary-dark"
            >
              {submitting ? "Guardando…" : "Guardar clave"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
