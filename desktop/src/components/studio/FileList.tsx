import { ArrowDown, ArrowLeftRight, ArrowUp, FileAudio, FileText, NotebookPen, X } from "lucide-react";
import { InfoTip } from "@/components/ui/InfoTip";
import { formatBytes } from "@/lib/format";
import type { DroppedFile } from "@/types/pipeline.types";

interface FileListProps {
  audios: DroppedFile[];
  baseNotes: DroppedFile[];
  docs: DroppedFile[];
  onRemove: (path: string) => void;
  onToggleDocRole: (path: string) => void;
  onMoveAudio?: (path: string, direction: "up" | "down") => void;
}

interface FileGroupProps {
  title: string;
  subtitle: string;
  tipWhat: string;
  tipWhen: string;
  items: DroppedFile[];
  icon: typeof FileAudio;
  allowRoleToggle?: boolean;
  roleToggleLabel?: string;
  allowReorder?: boolean;
  onRemove: (path: string) => void;
  onToggleDocRole: (path: string) => void;
  onMoveAudio?: (path: string, direction: "up" | "down") => void;
}

function FileGroup({
  title,
  subtitle,
  tipWhat,
  tipWhen,
  items,
  icon: Icon,
  allowRoleToggle,
  roleToggleLabel,
  allowReorder,
  onRemove,
  onToggleDocRole,
  onMoveAudio,
}: FileGroupProps) {
  if (items.length === 0) return null;

  return (
    <section className="rounded-lg border border-border bg-surface-elevated dark:border-border-dark dark:bg-surface-elevated-dark">
      <header className="flex items-center justify-between border-b border-border px-4 py-2.5 dark:border-border-dark">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary dark:text-primary-dark" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-ink dark:text-ink-dark">{title}</h3>
          <InfoTip label={title} align="left" what={tipWhat} when={tipWhen} />
          <span className="rounded-sm bg-surface px-1.5 py-0.5 font-mono text-xs tabular-nums text-ink-muted dark:bg-surface-dark dark:text-ink-muted-dark">
            {items.length}
          </span>
        </div>
        <span className="text-xs text-ink-muted dark:text-ink-muted-dark">{subtitle}</span>
      </header>
      <ul className="divide-y divide-border dark:divide-border-dark">
        {items.map((item, idx) => (
          <li key={item.path} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-ink dark:text-ink-dark">{item.name}</p>
              <p className="truncate font-mono text-xs text-ink-muted dark:text-ink-muted-dark">{item.path}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {item.sizeBytes !== undefined ? (
                <span className="font-mono text-xs tabular-nums text-ink-muted dark:text-ink-muted-dark">
                  {formatBytes(item.sizeBytes)}
                </span>
              ) : null}
              {allowReorder && onMoveAudio && items.length > 1 ? (
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveAudio(item.path, "up")}
                    className="rounded-md p-1 text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-30 dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark"
                    aria-label={`Subir ${item.name}`}
                    title="Subir en el orden"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => onMoveAudio(item.path, "down")}
                    className="rounded-md p-1 text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-30 dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark"
                    aria-label={`Bajar ${item.name}`}
                    title="Bajar en el orden"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : null}
              {allowRoleToggle && roleToggleLabel ? (
                <button
                  type="button"
                  onClick={() => onToggleDocRole(item.path)}
                  className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-primary/40 hover:text-primary dark:border-border-dark dark:text-ink-muted-dark dark:hover:text-primary-dark"
                  title={roleToggleLabel}
                >
                  <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden sm:inline">{roleToggleLabel}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onRemove(item.path)}
                className="rounded-md p-1 text-ink-muted transition-colors hover:bg-danger/10 hover:text-danger dark:text-ink-muted-dark"
                aria-label={`Quitar ${item.name}`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FileList({ audios, baseNotes, docs, onRemove, onToggleDocRole, onMoveAudio }: FileListProps) {
  return (
    <div className="flex flex-col gap-4">
      <FileGroup
        title="Audios de clase"
        subtitle="Se limpian y transcriben en orden"
        tipWhat="Grabaciones de voz o vídeo que ffmpeg limpia y transcribe bloque a bloque."
        tipWhen="Incluye aquí todos los audios de la sesión en el orden correcto."
        items={audios}
        icon={FileAudio}
        allowReorder
        onRemove={onRemove}
        onToggleDocRole={onToggleDocRole}
        onMoveAudio={onMoveAudio}
      />
      <FileGroup
        title="Apuntes base"
        subtitle="Se integran y completan con la clase"
        tipWhat="Apuntes previos que sirven de esqueleto para ampliarlos y corregirlos con la explicación del profesor."
        tipWhen="Úsalo cuando ya tengas un PDF/DOCX de apuntes y quieras fusionarlo con la clase."
        items={baseNotes}
        icon={NotebookPen}
        allowRoleToggle
        roleToggleLabel="Pasar a guía"
        onRemove={onRemove}
        onToggleDocRole={onToggleDocRole}
      />
      <FileGroup
        title="Guías y temarios"
        subtitle="Referencia para terminología y estructura"
        tipWhat="Diapositivas, boletines o temarios usados para extraer vocabulario técnico y ordenar los temas."
        tipWhen="Déjalo como guía cuando sea material de apoyo del profesor y no apuntes que quieras reescribir."
        items={docs}
        icon={FileText}
        allowRoleToggle
        roleToggleLabel="Pasar a apuntes base"
        onRemove={onRemove}
        onToggleDocRole={onToggleDocRole}
      />
    </div>
  );
}
