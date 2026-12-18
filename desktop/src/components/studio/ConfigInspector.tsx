import { ChevronDown, FolderOutput } from "lucide-react";
import { useState } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { cn } from "@/lib/cn";
import { pickFolder } from "@/services/engine.api";
import {
  AVAILABLE_MODELS,
  type ExportFormat,
  type OutputMode,
  type QualityPreset,
} from "@/types/pipeline.types";

const PRESET_PATCHES: Record<Exclude<QualityPreset, "custom">, Partial<StudioOptions>> = {
  fast: {
    chunkMinutes: 45,
    trimSilence: true,
    noDecisions: false,
    qualityJudge: false,
    disambiguateTerms: false,
    filterFiller: true,
    extractNotices: false,
  },
  balanced: {
    chunkMinutes: 30,
    trimSilence: true,
    noDecisions: false,
    qualityJudge: true,
    disambiguateTerms: true,
    filterFiller: true,
    extractNotices: true,
  },
  max: {
    chunkMinutes: 15,
    trimSilence: false,
    noDecisions: true,
    qualityJudge: true,
    disambiguateTerms: true,
    filterFiller: false,
    extractNotices: true,
  },
};

function detectPreset(options: StudioOptions): QualityPreset {
  for (const id of ["fast", "balanced", "max"] as const) {
    const patch = PRESET_PATCHES[id];
    const matches = (Object.keys(patch) as Array<keyof typeof patch>).every(
      (k) => options[k] === patch[k],
    );
    if (matches) return id;
  }
  return "custom";
}

export interface StudioOptions {
  mode: OutputMode;
  outputDir: string | null;
  keepMd: boolean;
  formats: ExportFormat[];
  trimSilence: boolean;
  qualityJudge: boolean;
  disambiguateTerms: boolean;
  filterFiller: boolean;
  extractNotices: boolean;
  useExtraInstructions: boolean;
  extraInstructions: string;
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
  const activePreset = detectPreset(options);

  const handlePickOutputDir = async () => {
    const dir = await pickFolder("Elegir carpeta de destino para los PDF");
    if (dir) onChange({ outputDir: dir });
  };

  return (
    <aside className="flex w-full shrink-0 flex-col gap-5 border-t border-border bg-surface-elevated p-4 pb-8 lg:min-h-0 lg:w-80 lg:overflow-y-auto lg:border-t-0 lg:border-l dark:border-border-dark dark:bg-surface-elevated-dark">
      <div>
        <div className="mb-2 flex items-center gap-1.5">
          <span className="text-sm font-semibold text-ink dark:text-ink-dark">Formato de salida</span>
          <InfoTip
            label="Formato de salida"
            what="Apuntes sintetiza la clase en temas, definiciones y ejemplos; Transcripción conserva todo lo dicho de forma literal."
            when="Usa Apuntes para estudiar directo o Transcripción si quieres cada palabra exacta."
          />
        </div>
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
        <div className="mb-1.5 flex items-center gap-1.5">
          <span className="text-sm font-medium text-ink dark:text-ink-dark">Carpeta de salida</span>
          <InfoTip
            label="Carpeta de salida"
            what="Directorio donde se guardarán los PDF (y .md opcionales) generados."
            when="Cámbialo si quieres guardar todos los apuntes en una carpeta distinta a la de los audios."
          />
        </div>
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

      <div>
        <div className="mb-1.5 flex items-center gap-1.5">
          <span className="text-sm font-medium text-ink dark:text-ink-dark">Exportar en</span>
          <InfoTip
            label="Exportar en"
            what="Formatos que se generan al terminar usando el mismo texto de salida (0 gasto extra de IA)."
            when="Marca varios si quieres estudiar en PDF y también importar los apuntes a Word, Obsidian o Notion."
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              {
                id: "pdf",
                label: "PDF",
                what: "Documento maquetado listo para imprimir, subrayar o leer en tablet.",
                when: "Déjalo marcado casi siempre como formato principal.",
              },
              {
                id: "docx",
                label: "Word (.docx)",
                what: "Documento editable compatible con Microsoft Word y Google Docs.",
                when: "Actívalo si vas a modificar el formato o combinarlo con otros trabajos.",
              },
              {
                id: "obsidian",
                label: "Obsidian (.md)",
                what: "Markdown con propiedades YAML arriba y [[enlaces]] entre temas si salen varios archivos.",
                when: "Ideal si guardas tus apuntes en un vault de Obsidian.",
              },
              {
                id: "notion",
                label: "Notion (.md)",
                what: "Markdown limpio sin etiquetas HTML para importar directo en Notion.",
                when: "Úsalo para arrastrar el .md dentro de una página de Notion.",
              },
            ] as const
          ).map((fmt) => {
            const checked = options.formats.includes(fmt.id);
            const toggleFormat = () => {
              if (checked && options.formats.length === 1) return;
              const next = checked
                ? options.formats.filter((f) => f !== fmt.id)
                : [...options.formats, fmt.id];
              onChange({ formats: next });
            };
            return (
              <div
                key={fmt.id}
                className="flex items-center justify-between gap-1.5 rounded-md border border-border px-2.5 py-2 text-xs dark:border-border-dark"
              >
                <span className="flex min-w-0 items-center gap-1 font-medium text-ink dark:text-ink-dark">
                  <label htmlFor={`fmt-${fmt.id}`} className="cursor-pointer truncate">
                    {fmt.label}
                  </label>
                  <InfoTip label={fmt.label} align="left" what={fmt.what} when={fmt.when} />
                </span>
                <input
                  id={`fmt-${fmt.id}`}
                  type="checkbox"
                  checked={checked}
                  onChange={toggleFormat}
                  className="h-4 w-4 shrink-0 cursor-pointer accent-primary"
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-2 rounded-md border border-border px-3 py-2.5 dark:border-border-dark">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-1.5 font-medium text-ink dark:text-ink-dark">
            <label htmlFor="extra-instr-checkbox" className="cursor-pointer">
              Instrucciones extra
            </label>
            <InfoTip
              label="Instrucciones extra"
              what="Texto libre opcional que se pasa tanto a la transcripción como a la síntesis final."
              when="Úsalo para concretar estilo, enfoque, idioma de términos o formato (ej. 'enfócate en fórmulas y ejemplos de examen')."
            />
          </span>
          <input
            id="extra-instr-checkbox"
            type="checkbox"
            checked={options.useExtraInstructions}
            onChange={(e) => onChange({ useExtraInstructions: e.target.checked })}
            className="h-4 w-4 cursor-pointer accent-primary"
          />
        </div>
        {options.useExtraInstructions ? (
          <textarea
            rows={3}
            value={options.extraInstructions}
            onChange={(e) => onChange({ extraInstructions: e.target.value })}
            placeholder="Ej.: Enfócate en ejemplos prácticos, incluye las fórmulas en LaTeX y usa un tono muy esquemático…"
            className="w-full resize-y rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted/70 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-ink-muted-dark/70"
          />
        ) : null}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold text-ink dark:text-ink-dark">Nivel de detalle</span>
            <InfoTip
              label="Presets de procesamiento"
              what="Rápido prioriza velocidad y menor uso de cuota; Equilibrado es el recomendado; Máximo detalle usa bloques cortos sin recortar ni omitir material."
              when="Usa Equilibrado por defecto o cambia en 1 clic según la dificultad de la clase."
            />
          </div>
          {activePreset === "custom" ? (
            <span className="rounded-sm bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary dark:bg-primary-dark/15 dark:text-primary-dark">
              Personalizado
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-md border border-border bg-surface p-1 dark:border-border-dark dark:bg-surface-dark">
          {(
            [
              { id: "fast", label: "Rápido" },
              { id: "balanced", label: "Equilibrado" },
              { id: "max", label: "Máximo" },
            ] as const
          ).map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(PRESET_PATCHES[preset.id])}
                className={cn(
                  "rounded-sm px-2 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-surface-elevated text-primary shadow-xs dark:bg-surface-elevated-dark dark:text-primary-dark"
                    : "text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark",
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-border pt-3 dark:border-border-dark">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className="flex w-full items-center justify-between text-sm font-medium text-ink dark:text-ink-dark"
          aria-expanded={advancedOpen}
        >
          <span>Modo experto</span>
          <ChevronDown
            className={cn("h-4 w-4 transition-transform", advancedOpen && "rotate-180")}
            aria-hidden="true"
          />
        </button>

        {advancedOpen ? (
          <div className="mt-3 flex flex-col gap-3 text-sm">
            <div>
              <div className="mb-1 flex items-center gap-1.5">
                <label htmlFor="model-select" className="text-xs font-medium text-ink-muted dark:text-ink-muted-dark">
                  Modelo principal
                </label>
                <InfoTip
                  label="Modelo principal"
                  what="Prioriza un modelo concreto de Gemini; si falla o se satura, rota automáticamente al resto de la cadena."
                  when="Déjalo en Automático salvo que quieras forzar un modelo específico."
                />
              </div>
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
                <div className="mb-1 flex items-center gap-1">
                  <label htmlFor="workers-input" className="text-xs font-medium text-ink-muted dark:text-ink-muted-dark">
                    Workers paralelos
                  </label>
                  <InfoTip
                    label="Workers paralelos"
                    align="left"
                    what="Número máximo de bloques o temas procesados a la vez repartidos entre tus claves API."
                    when="Bájalo a 1 si solo tienes una clave gratuita y te da errores 429; súbelo si tienes 3+ claves."
                  />
                </div>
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
                <div className="mb-1 flex items-center gap-1">
                  <label htmlFor="chunk-input" className="text-xs font-medium text-ink-muted dark:text-ink-muted-dark">
                    Bloque (min)
                  </label>
                  <InfoTip
                    label="Duración de bloque"
                    what="Duración máxima de cada fragmento en el que ffmpeg divide los audios largos antes de subirlos."
                    when="Usa 10-15 min si una clase es muy densa o falla por límite de tokens; 30 min es el estándar."
                  />
                </div>
                <input
                  id="chunk-input"
                  type="number"
                  min={5}
                  max={60}
                  value={options.chunkMinutes}
                  onChange={(e) => onChange({ chunkMinutes: Math.max(5, Math.min(60, Number(e.target.value) || 30)) })}
                  className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 font-mono text-sm tabular-nums text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-ink dark:text-ink-dark">
              <span className="flex items-center gap-1.5">
                <label htmlFor="trim-silence-checkbox" className="cursor-pointer">
                  Recortar silencios (&gt;7s → 3s)
                </label>
                <InfoTip
                  label="Recortar silencios"
                  what="Detecta silencios puros (<= -45 dB) de más de 7 segundos y los reduce a 3 segundos antes de subir el audio."
                  when="Mantenlo activo para ahorrar tokens y tiempo en pausas largas de pizarra; desactívalo solo si necesitas marcas de tiempo exactas."
                />
              </span>
              <input
                id="trim-silence-checkbox"
                type="checkbox"
                checked={options.trimSilence}
                onChange={(e) => onChange({ trimSilence: e.target.checked })}
                className="h-4 w-4 cursor-pointer accent-primary"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-ink dark:text-ink-dark">
              <span className="flex items-center gap-1.5">
                <label htmlFor="decisions-checkbox" className="cursor-pointer">
                  Usar triaje gratuito (gemini-decision-2)
                </label>
                <InfoTip
                  label="Triaje gratuito"
                  what="Evalúa qué documentos o bloques de PDFs escaneados tratan realmente sobre la clase antes de enviarlos al modelo principal."
                  when="Mantenlo activo para ahorrar cuota cuando metas muchos temarios o PDFs largos; desactívalo solo si quieres forzar envío completo."
                />
              </span>
              <input
                id="decisions-checkbox"
                type="checkbox"
                checked={!options.noDecisions}
                onChange={(e) => onChange({ noDecisions: !e.target.checked })}
                className="h-4 w-4 cursor-pointer accent-primary"
              />
            </div>

            {!options.noDecisions ? (
              <div className="space-y-2.5 border-l-2 border-primary/30 pl-2.5 dark:border-primary-dark/30">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-ink-muted dark:text-ink-muted-dark">
                    <span className="flex items-center gap-1.5">
                      <label htmlFor="threshold-range">Umbral de relevancia</label>
                      <InfoTip
                        label="Umbral de relevancia"
                        what="Probabilidad mínima (0.10–0.90) para incluir un documento o bloque en el procesamiento."
                        when="Bájalo (0.30) si descarta material útil; súbelo (0.65) si quieres filtrar más estricto."
                      />
                    </span>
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

                {(
                  [
                    {
                      key: "disambiguateTerms",
                      id: "disambiguate-checkbox",
                      label: "Desambiguar siglas con audio",
                      what: "Recorta 10s de audio donde haya [inaudible] o palabras dudosas y consulta a decision-2 (fallback a decision-1) frente al glosario.",
                      when: "Muy útil si el profesor usa muchas siglas o términos técnicos que el modelo suele confundir.",
                    },
                    {
                      key: "qualityJudge",
                      id: "quality-judge-checkbox",
                      label: "Juez de calidad de transcripción",
                      what: "Puntúa la coherencia de cada bloque transcrito (0–3) sin gastar tokens de salida y reintenta si sale mal.",
                      when: "Déjalo activo para evitar bloques incompletos o con frases rotas.",
                    },
                    {
                      key: "filterFiller",
                      id: "filter-filler-checkbox",
                      label: "Filtrar descansos y relleno",
                      what: "Detecta bloques completos que solo son pausas, pruebas de micro o charla sin contenido de clase.",
                      when: "Actívalo en grabaciones largas con descansos para no ensuciar los apuntes.",
                    },
                    {
                      key: "extractNotices",
                      id: "extract-notices-checkbox",
                      label: "Extraer avisos del profesor",
                      what: "Detecta fechas de examen, entregas o avisos importantes y los agrupa arriba del documento en Apuntes.",
                      when: "Ideal para tener en la primera página qué entra en el examen y fechas clave.",
                    },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-2 text-xs text-ink dark:text-ink-dark">
                    <span className="flex items-center gap-1.5">
                      <label htmlFor={item.id} className="cursor-pointer">
                        {item.label}
                      </label>
                      <InfoTip label={item.label} what={item.what} when={item.when} />
                    </span>
                    <input
                      id={item.id}
                      type="checkbox"
                      checked={options[item.key]}
                      onChange={(e) => onChange({ [item.key]: e.target.checked })}
                      className="h-4 w-4 cursor-pointer accent-primary"
                    />
                  </div>
                ))}
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 text-xs text-ink dark:text-ink-dark">
              <span className="flex items-center gap-1.5">
                <label htmlFor="cleanup-checkbox" className="cursor-pointer">
                  Conservar carpeta temporal (.clase_pipeline)
                </label>
                <InfoTip
                  label="Conservar carpeta temporal"
                  what="Evita borrar los audios limpios y transcripciones parciales en .clase_pipeline al terminar."
                  when="Útil si luego quieres regenerar los apuntes en otro modo sin volver a transcribir."
                />
              </span>
              <input
                id="cleanup-checkbox"
                type="checkbox"
                checked={options.noCleanup}
                onChange={(e) => onChange({ noCleanup: e.target.checked })}
                className="h-4 w-4 cursor-pointer accent-primary"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-ink dark:text-ink-dark">
              <span className="flex items-center gap-1.5">
                <label htmlFor="retranscribe-checkbox" className="cursor-pointer">
                  Forzar re-transcripción desde cero
                </label>
                <InfoTip
                  label="Forzar re-transcripción"
                  what="Ignora las transcripciones cacheadas de ejecuciones anteriores y vuelve a transcribir todos los bloques."
                  when="Úsalo si cambiaste de modelo, añadiste vocabulario nuevo o notas algún fallo en la caché previa."
                />
              </span>
              <input
                id="retranscribe-checkbox"
                type="checkbox"
                checked={options.forceRetranscribe}
                onChange={(e) => onChange({ forceRetranscribe: e.target.checked })}
                className="h-4 w-4 cursor-pointer accent-primary"
              />
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
