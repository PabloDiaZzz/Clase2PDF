import { ChevronDown, FolderOutput } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { pickFolder } from "@/services/engine.api";
import { AVAILABLE_MODELS, type OutputMode } from "@/types/pipeline.types";

export interface StudioOptions {
  mode: OutputMode;
  outputDir: string | null;
  keepMd: boolean;
  model: string;
  maxWorkers: number;
  chunkMinutes: number;
  noDecisions: boolean;
  triageThreshold: number;
  noCleanup: boolean;
  forceRetranscribe: boolean;
}

interface ConfigInspectorProps {
  options: StudioOptions;
  onChange: (patch: Partial<StudioOptions>) => void;
}

export function ConfigInspector({ options, onChange }: ConfigInspectorProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const handlePickOutputDir = async () => {
    const dir = await pickFolder("Elegir carpeta de destino para los PDF");
    if (dir) onChange({ outputDir: dir });
  };

  return (
    <aside className="flex w-full shrink-0 flex-col gap-5 border-t border-border bg-surface-elevated p-4 lg:w-80 lg:border-t-0 lg:border-l dark:border-border-dark dark:bg-surface-elevated-dark">
      <div>
        <span className="mb-2 block text-sm font-semibold text-ink dark:text-ink-dark">Formato de salida</span>
        <div className="grid grid-cols-2 rounded-md border border-border bg-surface p-1 dark:border-border-dark dark:bg-surface-dark">
          {(
            [
              { id: "apuntes", label: "Apuntes" },
              { id: "transcripcion", label: "Transcripción" },
            ] as const
          ).map((item) => {
            const active = options.mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange({ mode: item.id })}
                className={cn(
                  "rounded-sm px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-surface-elevated text-primary shadow-xs dark:bg-surface-elevated-dark dark:text-primary-dark"
                    : "text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-ink-muted dark:text-ink-muted-dark">
          {options.mode === "apuntes"
            ? "Sintetiza explicaciones en apuntes estructurados y divide en varios PDF si es largo."
            : "Mantiene la transcripción literal limpia sin resumir contenido."}
        </p>
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-ink dark:text-ink-dark">Carpeta de salida</span>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 rounded-md border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark">
            <span className="block truncate">{options.outputDir ?? "Misma carpeta de los audios"}</span>
          </div>
          <button
            type="button"
            onClick={() => void handlePickOutputDir()}
            className="shrink-0 rounded-md border border-border bg-surface p-2 text-ink hover:bg-border/40 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
            aria-label="Elegir carpeta de salida"
          >
            <FolderOutput className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {options.outputDir ? (
          <button
            type="button"
            onClick={() => onChange({ outputDir: null })}
            className="mt-1 text-xs text-primary hover:underline dark:text-primary-dark"
          >
            Restaurar carpeta original
          </button>
        ) : null}
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5 text-sm dark:border-border-dark">
        <span className="font-medium text-ink dark:text-ink-dark">Guardar también Markdown (.md)</span>
        <input
          type="checkbox"
          checked={options.keepMd}
          onChange={(e) => onChange({ keepMd: e.target.checked })}
          className="h-4 w-4 accent-primary"
        />
      </label>

      <div className="border-t border-border pt-3 dark:border-border-dark">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className="flex w-full items-center justify-between text-sm font-medium text-ink dark:text-ink-dark"
          aria-expanded={advancedOpen}
        >
          <span>Opciones avanzadas</span>
          <ChevronDown
            className={cn("h-4 w-4 transition-transform", advancedOpen && "rotate-180")}
            aria-hidden="true"
          />
        </button>

        {advancedOpen ? (
          <div className="mt-3 flex flex-col gap-3 text-sm">
            <div>
              <label htmlFor="model-select" className="mb-1 block text-xs font-medium text-ink-muted dark:text-ink-muted-dark">
                Modelo principal
              </label>
              <select
                id="model-select"
                value={options.model}
                onChange={(e) => onChange({ model: e.target.value })}
                className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
              >
                {AVAILABLE_MODELS.map((m) => (
                  <option key={m.value || "auto"} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="workers-input" className="mb-1 block text-xs font-medium text-ink-muted dark:text-ink-muted-dark">
                  Workers paralelos
                </label>
                <input
                  id="workers-input"
                  type="number"
                  min={1}
                  max={6}
                  value={options.maxWorkers}
                  onChange={(e) => onChange({ maxWorkers: Math.max(1, Math.min(6, Number(e.target.value) || 1)) })}
                  className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 font-mono text-sm tabular-nums text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
                />
              </div>
              <div>
                <label htmlFor="chunk-input" className="mb-1 block text-xs font-medium text-ink-muted dark:text-ink-muted-dark">
                  Bloque (min)
                </label>
                <input
                  id="chunk-input"
                  type="number"
                  min={5}
                  max={60}
                  value={options.chunkMinutes}
                  onChange={(e) => onChange({ chunkMinutes: Math.max(5, Math.min(60, Number(e.target.value) || 20)) })}
                  className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 font-mono text-sm tabular-nums text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-ink dark:text-ink-dark">
              <span>Usar triaje gratuito (gemini-decision-1)</span>
              <input
                type="checkbox"
                checked={!options.noDecisions}
                onChange={(e) => onChange({ noDecisions: !e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
            </label>

            {!options.noDecisions ? (
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-ink-muted dark:text-ink-muted-dark">
                  <label htmlFor="threshold-range">Umbral de relevancia</label>
                  <span className="font-mono tabular-nums">{options.triageThreshold.toFixed(2)}</span>
                </div>
                <input
                  id="threshold-range"
                  type="range"
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  value={options.triageThreshold}
                  onChange={(e) => onChange({ triageThreshold: Number(e.target.value) })}
                  className="w-full accent-primary"
                />
              </div>
            ) : null}

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-ink dark:text-ink-dark">
              <span>Conservar carpeta temporal (.clase_pipeline)</span>
              <input
                type="checkbox"
                checked={options.noCleanup}
                onChange={(e) => onChange({ noCleanup: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-ink dark:text-ink-dark">
              <span>Forzar re-transcripción desde cero</span>
              <input
                type="checkbox"
                checked={options.forceRetranscribe}
                onChange={(e) => onChange({ forceRetranscribe: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
            </label>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
