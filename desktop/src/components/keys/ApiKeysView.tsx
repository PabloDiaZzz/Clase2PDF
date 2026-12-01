import { CheckCircle2, KeyRound, Plus, RefreshCw, Trash2, XCircle } from "lucide-react";
import { useState } from "react";
import { AddKeyModal } from "@/components/keys/AddKeyModal";
import type { ApiKeyEntry, ApiTestResult } from "@/types/pipeline.types";

interface ApiKeysViewProps {
  keys: ApiKeyEntry[];
  testMap: Record<number, ApiTestResult>;
  loading: boolean;
  testing: boolean;
  error: string | null;
  onAdd: (key: string, verify: boolean) => Promise<void>;
  onDelete: (slot: number) => Promise<void>;
  onTestAll: () => Promise<void>;
}

export function ApiKeysView({
  keys,
  testMap,
  loading,
  testing,
  error,
  onAdd,
  onDelete,
  onTestAll,
}: ApiKeysViewProps) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink dark:text-ink-dark">Claves de Gemini API</h2>
          <p className="text-sm text-ink-muted dark:text-ink-muted-dark">
            Añade varias claves de proyectos distintos para rotar límites y transcribir bloques en paralelo.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void onTestAll()}
            disabled={testing || keys.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm font-medium text-ink hover:bg-surface disabled:opacity-45 dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
          >
            <RefreshCw className={`h-4 w-4 ${testing ? "animate-spin" : ""}`} aria-hidden="true" />
            Probar todas
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-white hover:bg-primary-hover dark:bg-primary-dark"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Añadir clave
          </button>
        </div>
      </header>

      {error ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/8 px-3.5 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-ink-muted dark:text-ink-muted-dark">Cargando claves guardadas…</p>
      ) : keys.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface-elevated px-6 py-12 text-center dark:border-border-dark dark:bg-surface-elevated-dark">
          <KeyRound className="mb-3 h-7 w-7 text-primary dark:text-primary-dark" aria-hidden="true" />
          <p className="text-base font-semibold text-ink dark:text-ink-dark">No hay claves guardadas</p>
          <p className="mt-1 max-w-md text-sm text-ink-muted dark:text-ink-muted-dark">
            Necesitas al menos una clave gratuita de Google AI Studio para transcribir clases y generar apuntes.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover dark:bg-primary-dark"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Añadir primera clave
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-surface-elevated dark:border-border-dark dark:bg-surface-elevated-dark">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface text-xs font-medium text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark">
                <th className="px-4 py-2.5">Slot</th>
                <th className="px-4 py-2.5">Clave</th>
                <th className="px-4 py-2.5">Estado</th>
                <th className="px-4 py-2.5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border dark:divide-border-dark">
              {keys.map((entry) => {
                const test = testMap[entry.slot];
                return (
                  <tr key={entry.slot}>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-muted dark:text-ink-muted-dark">
                      API {entry.slot}
                    </td>
                    <td className="px-4 py-3 font-mono text-sm text-ink dark:text-ink-dark">{entry.masked}</td>
                    <td className="px-4 py-3">
                      {!test ? (
                        <span className="text-xs text-ink-muted dark:text-ink-muted-dark">Sin comprobar</span>
                      ) : test.ok ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Activa
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-danger">
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          {test.error || "Error"}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDelete(entry.slot)}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Eliminar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AddKeyModal open={modalOpen} onClose={() => setModalOpen(false)} onSave={onAdd} />
    </div>
  );
}
